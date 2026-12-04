# Server fix: CSRF 403 for native API clients

Handoff note for the server maintainer. Reproduced against `api.200144.xyz`
(v0.16.5) and confirmed against the source at `fd8ff24`.

## Symptom

In the Android client, every **write** fails with the alert

```
CSRF check failed
```

Creates, edits and deletes — bookmarks, collections, backups, S3 settings,
account fields — while **reads work normally**. Nothing in the app's own logs
points at the client: the request reaches the server and the server answers

```json
{"error":"csrf","errorMessage":"CSRF check failed","result":false}
```

## Cause

`internal/httpapi/server.go`, `(*Server).csrf` (around line 480 at `fd8ff24`):
for a cookie-authenticated unsafe method it only allows the request when one of
these holds:

1. `Origin` is present and allowlisted;
2. `Origin` is absent **and** `Sec-Fetch-Site: same-origin`;
3. the extension marker is present.

A native HTTP client sends **neither `Origin` nor `Sec-Fetch-Site`** — those are
browser-populated headers. React Native's `fetch` (OkHttp) does not synthesise
them, so branch 1 and 2 both miss and every write falls through to the 403.

GET/HEAD/OPTIONS are exempt, which is exactly why reading a library works and
changing it does not.

## Evidence

Session cookie obtained through `POST /v1/auth/email/login`, then
`PUT /v1/user` with the same cookie:

| headers sent | status |
| --- | --- |
| *(none — what the app sends)* | **403 `csrf`** |
| `Sec-Fetch-Site: same-origin` | 200 |
| `Sec-Fetch-Site: cross-site` | 403 `csrf` |
| `Origin: https://api.200144.xyz` | 200 |
| `Origin: https://web.200144.xyz` | 200 |
| `Origin: null` | 403 `csrf` |
| `Origin: https://evil.example` | 403 `csrf` |

That matrix matches the code exactly, and matches the reported symptom: reads
fine, writes rejected.

## Why this is the server's bug, not the client's

- `docs/auth-security.md` opens with *“No custom protocol requirements that
  official clients do not send (no CSRF tokens, …)”*, and §10 repeats that API
  JSON requests must not need a CSRF token. The current rule nevertheless
  requires a header that only browsers generate.
- CSRF is a **browser** attack: it works because the browser attaches the
  victim's cookies to a request a third-party page caused. A native client never
  does that on someone else's behalf, and it can set `Origin`/`Sec-Fetch-Site` to
  anything it likes — so this check screens out no attacker, only non-browser
  clients.
- The exemption is precise: browsers always send `Origin` on unsafe CORS-eligible
  methods and `Sec-Fetch-Site` on every request since 2019. A request carrying
  **neither** is a script, a CLI or a mobile client. Cross-site form posts still
  carry `Origin` or `Sec-Fetch-Site: cross-site` and remain rejected.

## Fix (recommended)

Add a native-client branch to `csrf`, after the existing `Sec-Fetch-Site` check
and before the extension branch:

```go
		if origin == "" && strings.EqualFold(r.Header.Get("Sec-Fetch-Site"), "same-origin") {
			next.ServeHTTP(w, r)
			return
		}

		// Native clients (the Android app, CLI tools, curl) are not browsers: they
		// send neither Origin nor Sec-Fetch-Site, and they cannot be CSRF'd because
		// they never attach a third party's cookies. Browsers always send at least
		// one of the two headers on a cross-site write, so "neither" identifies a
		// non-browser caller. The Android client also marks itself, which lets a
		// future tightening key on the marker instead.
		if isNativeClient(r) {
			next.ServeHTTP(w, r)
			return
		}
```

and add, next to `isExtensionRequest`:

```go
// isNativeClient reports a request that cannot have been produced by a browser
// page: no Origin, no Sec-Fetch-Site, or an explicit mobile-client marker.
func isNativeClient(r *http.Request) bool {
	client := strings.ToLower(strings.TrimSpace(r.Header.Get("X-Boond-Client")))
	if client == "android" || client == "ios" {
		return true
	}
	return r.Header.Get("Origin") == "" && r.Header.Get("Sec-Fetch-Site") == ""
}
```

The second condition alone unblocks **existing installed builds** (v0.8.8 and
earlier send neither header); the marker branch is what newer builds
(v0.8.9+, which sends `X-Boond-Client: android`) can be gated on later.

If you prefer not to accept header-less requests at all, key the exemption on the
marker only — but then every user must update the app before they can write
anything.

## Tests to add

`internal/httpapi/router_test.go` (uses `testServer(t)` and the package-private
`cookieKey`; `AllowedOrigins` there is `http://localhost:8080`):

```go
func TestCSRFNativeClients(t *testing.T) {
	s := testServer(t)
	next := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	})

	cases := []struct {
		name, origin, sfs, client string
		want                      int
	}{
		{"native app sends no browser headers", "", "", "", http.StatusNoContent},
		{"native app marker", "", "", "android", http.StatusNoContent},
		{"browser same-origin", "", "same-origin", "", http.StatusNoContent},
		{"allowed origin", "http://localhost:8080", "", "", http.StatusNoContent},
		{"cross-site fetch", "", "cross-site", "", http.StatusForbidden},
		{"null origin", "null", "", "", http.StatusForbidden},
		{"evil origin", "https://evil.example", "", "", http.StatusForbidden},
	}

	for _, tc := range cases {
		req := httptest.NewRequest(http.MethodPost, "/v1/collection", nil)
		req = req.WithContext(context.WithValue(req.Context(), cookieKey, true))
		if tc.origin != "" {
			req.Header.Set("Origin", tc.origin)
		}
		if tc.sfs != "" {
			req.Header.Set("Sec-Fetch-Site", tc.sfs)
		}
		if tc.client != "" {
			req.Header.Set("X-Boond-Client", tc.client)
		}
		rec := httptest.NewRecorder()
		s.csrf(next).ServeHTTP(rec, req)
		if rec.Code != tc.want {
			t.Errorf("%s: status=%d want=%d body=%s", tc.name, rec.Code, tc.want, rec.Body.String())
		}
	}
}
```

Keep `TestExtensionCSRF` as is — the extension branch is unchanged.

## Docs to update

`docs/auth-security.md` §10 — add after the two existing bullets:

```markdown
- **Native clients** (the mobile app, CLI tools) send neither header; requests
  with no `Origin` and no `Sec-Fetch-Site` are allowed because browsers always
  send at least one on a cross-site write. The Android client also sets
  `X-Boond-Client: android`, which can be used to tighten this rule later.
```

`docs/testing.md` — two rows contradict the new behaviour:

- line ~283: `| cookie write without Origin/Referer | 403 / csrf |` →
  `| browser cookie write without Origin/Sec-Fetch-Site | 403 / csrf |`
  and add `| native client write (no Origin, no Sec-Fetch-Site) | 2xx |`
- line ~480: `TestCSRFMatrix` is documented but does not exist in
  `internal/httpapi`; either add it (the table above is a good shape) or update
  the row to `TestCSRFNativeClients` / `TestExtensionCSRF`.

## Verification

```sh
go build ./...
go test ./internal/httpapi -run 'CSRF' -v
```

Then, against the deployed instance, with a real session cookie:

```sh
# expect 200 after the fix (403 before)
curl -s -o /dev/null -w '%{http_code}\n' -X PUT https://HOST/v1/user \
  -H "Content-Type: application/json" \
  -H "Cookie: boond_session=..." \
  --data '{"fullName":"Boond Demo"}'
```

And in the app: create a collection, edit a bookmark, save the S3 destination,
start a backup — all four were 403 before the fix.

## Client side (already done, no action needed here)

`Boond-Dev/android` now sends, on every API request
(`src/data/modules/headers.js`, wired into `src/data/modules/api.js` and the few
screens that call `fetch` directly):

```
X-Boond-Client: android
```

`Sec-Fetch-Site: same-origin` was the first workaround and is deliberately gone:
spoofing a browser-only header works, but it says something untrue and would break
if the server starts checking the Host alongside it. The marker is the honest
signal, and it is what the tightened rule should key on.

Existing installs (v0.8.8 and earlier, which send neither header) still need the
server-side allowance for header-less requests.
