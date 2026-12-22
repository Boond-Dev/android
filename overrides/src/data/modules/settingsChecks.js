// GitHub's latest release endpoint only lists stable releases. An installed
// prerelease trails a stable release with the same major/minor/patch.
export function hasNewRelease(latest, installed) {
	const parse = value=>/^v?(\d+)\.(\d+)\.(\d+)(-[\w.-]+)?(?:\+[\w.-]+)?$/i.exec(value)
	const next = parse(latest)
	const current = parse(installed)
	if (!next || !current || next[4])
		throw new Error('Could not compare release versions')
	for (let i=1; i<=3; i++)
		if (Number(next[i]) != Number(current[i]))
			return Number(next[i]) > Number(current[i])
	return !!current[4]
}

// A web redirect can be a login page, a successful deletion or a proxy.
// Never infer deletion from a generic successful response.
export async function deletionOutcome(res, endpoint) {
	if (res.redirected || (res.url && endpoint && res.url != endpoint)) return {}
	if (!(res.headers.get('Content-Type') || '').toLowerCase().includes('json'))
		return {}
	const json = await res.json().catch(()=>null)
	if (json?.error || json?.errorMessage || json?.result === false)
		return { error: json.errorMessage || json.error || 'Could not delete the account' }
	return { confirmed: res.ok && json?.result === true }
}
