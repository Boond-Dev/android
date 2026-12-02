# Creates a demo account on a Boond server and fills it with realistic content,
# so the Android client can be screenshotted for the Play Store listing.
#
#   pwsh -File scripts/seed-demo-user.ps1 -BaseUrl https://api.example.com `
#       -Invite <invite-code> -Name drifty -Email drifty@example.com -Password '...'
#
# The script is safe to re-run: collections are matched by title and bookmarks by
# link, so nothing is duplicated.

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$BaseUrl,
    [string]$Invite = 'driftydrifty',
    [string]$Name = 'drifty',
    [string]$Email = '',
    [string]$Password = '',
    [switch]$SkipSignup
)

$ErrorActionPreference = 'Stop'

$base = $BaseUrl.TrimEnd('/')
if ($base -match '/v1$') { $base = $base.Substring(0, $base.Length - 3) }
$api = "$base/v1"

if (-not $Email) { $Email = "$Name@$([uri]$base | ForEach-Object { $_.Host })" }
if (-not $Password) { $Password = 'BoondDemo-2026!' }

$origin = $base
$headers = @{
    'User-Agent'     = 'boond-seed/1.0'
    'Accept'         = 'application/json'
    'Origin'         = $origin
    'Sec-Fetch-Site' = 'same-origin'
}

# The server normalises links (drops www., adds a trailing slash), so compare on
# a canonical form to keep re-runs idempotent.
function ConvertTo-LinkKey([string]$url) {
    $x = $url.Trim().ToLowerInvariant()
    $x = $x -replace '^https?://', ''
    $x = $x -replace '^www\.', ''
    return $x.TrimEnd('/')
}

function Invoke-Boond {
    param(
        [string]$Method = 'GET',
        [string]$Path,
        $Body,
        [switch]$Raw
    )
    $uri = "$api/$($Path.TrimStart('/'))"
    $params = @{
        Method      = $Method
        Uri         = $uri
        Headers     = $headers
        WebSession  = $script:session
        TimeoutSec  = 60
    }
    if ($null -ne $Body) {
        $params.Body = ($Body | ConvertTo-Json -Depth 8 -Compress)
        $params.ContentType = 'application/json'
    }

    try {
        $res = Invoke-WebRequest @params
    } catch {
        $resp = $_.Exception.Response
        if ($resp) {
            $text = $_.ErrorDetails.Message
            if (-not $text -and $resp.Content) {
                $text = $resp.Content.ReadAsStringAsync().Result
            }
            throw "$Method $Path -> HTTP $([int]$resp.StatusCode): $text"
        }
        throw
    }
    if ($Raw) { return $res.Content }
    if (-not $res.Content) { return @{} }
    return $res.Content | ConvertFrom-Json
}

# ---------------------------------------------------------------- account ----
$script:session = New-Object Microsoft.PowerShell.Commands.WebRequestSession

if (-not $SkipSignup) {
    Write-Host "Signing up $Name <$Email> ..."
    try {
        $null = Invoke-Boond -Method POST -Path 'auth/email/signup' -Body @{
            name = $Name; email = $Email; password = $Password; invite = $Invite
        }
        Write-Host '  created'
    } catch {
        if ($_.Exception.Message -match '409|Conflict|could not create') {
            Write-Host '  account already exists, continuing'
        } else {
            throw
        }
    }
}

Write-Host 'Logging in ...'
$login = Invoke-Boond -Method POST -Path 'auth/email/login' -Body @{ email = $Email; password = $Password }
if ($login.tfa) { throw 'Account has 2FA enabled; disable it before seeding.' }

$me = Invoke-Boond -Path 'user'
$userId = $me.user._id
Write-Host "  logged in as $($me.user.name) (#$userId), email confirmed: $($me.user.emailConfirmed)"

# profile
try {
    $null = Invoke-Boond -Method PUT -Path 'user' -Body @{ fullName = 'Boond Demo' }
} catch {
    Write-Warning "Could not set full name: $($_.Exception.Message)"
}

# avatar: the Boond drop, uploaded straight from the launcher asset
$avatarPath = Join-Path $PSScriptRoot '..\android\app\src\main\res\mipmap-xxxhdpi\ic_launcher_foreground.png'
if (Test-Path $avatarPath) {
    try {
        $avatarSrc = Resolve-Path $avatarPath
        $null = Invoke-WebRequest -Method PUT -Uri "$api/user/avatar" -Headers $headers `
            -WebSession $session -Form @{ avatar = Get-Item $avatarSrc } -TimeoutSec 60
        Write-Host '  avatar uploaded'
    } catch {
        Write-Warning "Avatar upload skipped: $($_.Exception.Message)"
    }
}

# ------------------------------------------------------------ collections ----
$collections = @(
    @{ title = 'Design Inspiration'; public = $true },
    @{ title = 'Reading List' },
    @{ title = 'Recipes' },
    @{ title = 'Travel' },
    @{ title = 'Dev Tools' },
    @{ title = 'Photography' },
    @{ title = 'Home Lab' }
)

$existing = (Invoke-Boond -Path 'collections').items
$ids = @{}
foreach ($c in $existing) { $ids[$c.title] = $c._id }

foreach ($c in $collections) {
    if ($ids.ContainsKey($c.title)) { Write-Host "  collection exists: $($c.title)"; continue }
    $body = @{ title = $c.title }
    if ($c.public) { $body.public = $true }
    $created = Invoke-Boond -Method POST -Path 'collection' -Body $body
    $ids[$c.title] = $created.item._id
    Write-Host "  collection created: $($c.title) (#$($created.item._id))"
}

# -------------------------------------------------------------- bookmarks ----
$data = @{
    'Design Inspiration' = @(
        @{ link = 'https://dribbble.com'; title = 'Dribbble - Discover the world''s top designers'; excerpt = 'Shots, designers and jobs from the design community.'; tags = @('design', 'inspiration') }
        @{ link = 'https://www.behance.net'; title = 'Behance - Creative portfolios'; excerpt = 'Showcase and discover creative work.'; tags = @('design', 'portfolio') }
        @{ link = 'https://www.awwwards.com'; title = 'Awwwards - Website awards'; excerpt = 'The awards for design, creativity and innovation on the internet.'; tags = @('design', 'web') }
        @{ link = 'https://mobbin.com'; title = 'Mobbin - Mobile design patterns'; excerpt = 'Hand-picked screenshots of the best mobile flows.'; tags = @('design', 'mobile', 'patterns') }
        @{ link = 'https://www.refactoringui.com'; title = 'Refactoring UI'; excerpt = 'Learn how to design beautiful interfaces without a design background.'; tags = @('design', 'book') }
        @{ link = 'https://godly.website'; title = 'Godly - Astronomically good web design'; excerpt = 'A curated gallery of the best of the web.'; tags = @('design', 'inspiration') }
        @{ link = 'https://type-scale.com'; title = 'Type Scale - A visual calculator'; excerpt = 'Preview and pick a typographic scale.'; tags = @('design', 'typography', 'tools') }
    )
    'Reading List' = @(
        @{ link = 'https://paulgraham.com/greatwork.html'; title = 'How to Do Great Work'; excerpt = 'The tempting mistake is to let your curiosity be led by what others think is important.'; tags = @('read later', 'essay') }
        @{ link = 'https://grugbrain.dev'; title = 'The Grug Brained Developer'; excerpt = 'A layman''s guide to thinking like the computer.'; tags = @('read later', 'programming') }
        @{ link = 'https://jvns.ca/blog/2024/05/01/how-to-find-a-good-bug-report/'; title = 'How to find a good bug report'; excerpt = 'A practical guide to triaging issues.'; tags = @('read later', 'debugging') }
        @{ link = 'https://stripe.com/blog/engineering'; title = 'Stripe - Engineering blog'; excerpt = 'Notes on building reliable APIs and payment infrastructure.'; tags = @('read later', 'engineering') }
        @{ link = 'https://blog.cloudflare.com'; title = 'Cloudflare blog'; excerpt = 'Internet infrastructure, performance and security.'; tags = @('read later', 'infra') }
    )
    'Recipes' = @(
        @{ link = 'https://www.seriouseats.com/the-best-chili-recipe'; title = 'The Best Chili Ever'; excerpt = 'A deeply flavorful chili with real chiles and a rich, thick body.'; tags = @('recipe', 'chili') }
        @{ link = 'https://www.budgetbytes.com'; title = 'Budget Bytes - Delicious food, easy on the wallet'; excerpt = 'Cheap, tasty recipes with cost per serving.'; tags = @('recipe', 'budget') }
        @{ link = 'https://cooking.nytimes.com'; title = 'NYT Cooking - Recipes'; excerpt = 'Guides and recipes from the Times.'; tags = @('recipe') }
        @{ link = 'https://www.kingarthurbaking.com/recipes'; title = 'King Arthur Baking - Recipes'; excerpt = 'Breads, sourdough and everything else that rises.'; tags = @('recipe', 'baking') }
        @{ link = 'https://www.maangchi.com'; title = 'Maangchi - Korean cooking'; excerpt = 'Korean recipes, step by step.'; tags = @('recipe', 'korean') }
    )
    'Travel' = @(
        @{ link = 'https://www.atlasobscura.com'; title = 'Atlas Obscura - Wonders of the world'; excerpt = 'A guide to the world''s hidden places.'; tags = @('travel', 'inspiration') }
        @{ link = 'https://www.seat61.com'; title = 'The Man in Seat 61'; excerpt = 'How to travel Europe by train.'; tags = @('travel', 'train') }
        @{ link = 'https://www.rome2rio.com'; title = 'Rome2Rio - Plan any trip'; excerpt = 'Compare routes by plane, train, bus and car.'; tags = @('travel', 'tools') }
        @{ link = 'https://nomadlist.com'; title = 'Nomad List'; excerpt = 'Find cities to live and work remotely.'; tags = @('travel', 'remote') }
    )
    'Dev Tools' = @(
        @{ link = 'https://github.com'; title = 'GitHub'; excerpt = 'Where the code lives.'; tags = @('tools', 'git') }
        @{ link = 'https://excalidraw.com'; title = 'Excalidraw - Virtual whiteboard'; excerpt = 'Hand-drawn style diagrams in the browser.'; tags = @('tools', 'diagrams') }
        @{ link = 'https://regex101.com'; title = 'regex101 - Regex tester'; excerpt = 'Test and explain regular expressions.'; tags = @('tools', 'regex') }
        @{ link = 'https://hoppscotch.io'; title = 'Hoppscotch - API client'; excerpt = 'Open source Postman alternative.'; tags = @('tools', 'api') }
        @{ link = 'https://caniuse.com'; title = 'Can I use - Browser support'; excerpt = 'Compatibility tables for web platform features.'; tags = @('tools', 'web') }
        @{ link = 'https://squoosh.app'; title = 'Squoosh - Image compression'; excerpt = 'Compare image codecs right in the browser.'; tags = @('tools', 'images') }
    )
    'Photography' = @(
        @{ link = 'https://unsplash.com'; title = 'Unsplash - Beautiful free images'; excerpt = 'Freely usable photos from the internet.'; tags = @('photo', 'stock') }
        @{ link = 'https://500px.com'; title = '500px - Photography community'; excerpt = 'Discover and share great photography.'; tags = @('photo') }
        @{ link = 'https://www.lensrentals.com/blog'; title = 'Lens Rentals blog'; excerpt = 'Lens teardowns, MTF charts and rental advice.'; tags = @('photo', 'gear') }
        @{ link = 'https://www.photopills.com'; title = 'PhotoPills - Plan your shots'; excerpt = 'Sun, moon and milky way planning.'; tags = @('photo', 'tools') }
    )
    'Home Lab' = @(
        @{ link = 'https://www.proxmox.com/en/proxmox-virtual-environment'; title = 'Proxmox VE'; excerpt = 'Virtualisation platform for the home lab.'; tags = @('selfhosted', 'virtualisation') }
        @{ link = 'https://www.linuxserver.io'; title = 'LinuxServer.io - Container images'; excerpt = 'Well maintained Docker images for self-hosting.'; tags = @('selfhosted', 'docker') }
        @{ link = 'https://github.com/awesome-selfhosted/awesome-selfhosted'; title = 'Awesome Selfhosted'; excerpt = 'A list of free software network services you can host.'; tags = @('selfhosted', 'list') }
        @{ link = 'https://www.reddit.com/r/selfhosted'; title = 'r/selfhosted'; excerpt = 'Community of people running their own services.'; tags = @('selfhosted', 'community') }
        @{ link = 'https://caddyserver.com'; title = 'Caddy - Automatic HTTPS'; excerpt = 'A web server with automatic certificates.'; tags = @('selfhosted', 'server') }
    )
}

$existingLinks = @{}
$page = 0
while ($true) {
    $batch = Invoke-Boond -Path "raindrops/0?perpage=100&page=$page"
    foreach ($r in $batch.items) { $existingLinks[(ConvertTo-LinkKey $r.link)] = $r._id }
    if (-not $batch.items -or $batch.items.Count -lt 100) { break }
    $page++
}
Write-Host "existing bookmarks: $($existingLinks.Count)"

$newIds = @()
foreach ($collectionTitle in $data.Keys) {
    $collectionId = $ids[$collectionTitle]
    $items = @()
    foreach ($b in $data[$collectionTitle]) {
        if ($existingLinks.ContainsKey((ConvertTo-LinkKey $b.link))) { continue }
        $items += @{
            link        = $b.link
            title       = $b.title
            excerpt     = $b.excerpt
            tags        = $b.tags
            collectionId = $collectionId
        }
    }
    if (-not $items) { continue }

    $res = Invoke-Boond -Method POST -Path 'raindrops' -Body @{ items = $items }
    foreach ($item in $res.items) { $newIds += $item }
    Write-Host "  ${collectionTitle}: +$($items.Count)"
}

# refresh the link map so the highlights below can target the new bookmarks
$existingLinks = @{}
$page = 0
while ($true) {
    $batch = Invoke-Boond -Path "raindrops/0?perpage=100&page=$page"
    foreach ($r in $batch.items) { $existingLinks[(ConvertTo-LinkKey $r.link)] = $r._id }
    if (-not $batch.items -or $batch.items.Count -lt 100) { break }
    $page++
}

# -------------------------------------------------------------- highlights ----
# A couple of annotated bookmarks, so highlights and notes show up on screenshots.
$highlightTargets = @(
    @{ link = 'https://paulgraham.com/greatwork.html'; note = 'Re-read this twice. The curiosity point is the whole essay.'; highlights = @(
            @{ text = 'The way to do great work is to become the best in the world at something.'; color = 'yellow'; note = '' },
            @{ text = 'Curiosity is the best guide to what to work on.'; color = 'blue'; note = 'Common thread with the Stripe talk.' }
        ) },
    @{ link = 'https://grugbrain.dev'; note = ''; highlights = @(
            @{ text = 'complexity is the big enemy'; color = 'green'; note = '' }
        ) }
)

foreach ($t in $highlightTargets) {
    if (-not $existingLinks.ContainsKey((ConvertTo-LinkKey $t.link))) { continue }
    $id = $existingLinks[(ConvertTo-LinkKey $t.link)]
    try {
        $null = Invoke-Boond -Method PUT -Path "raindrop/$id" -Body @{
            note       = $t.note
            highlights = $t.highlights
        }
        Write-Host "  highlights added to $($t.link)"
    } catch {
        Write-Warning "Highlights for $($t.link): $($_.Exception.Message)"
    }
}

# ------------------------------------------------------------------ report ----
$final = Invoke-Boond -Path 'user'
$collectionsNow = (Invoke-Boond -Path 'collections').items
Write-Host ''
Write-Host 'Demo account ready'
Write-Host "  server:    $base"
Write-Host "  username:  $($final.user.name)"
Write-Host "  email:     $Email"
Write-Host "  password:  $Password"
Write-Host "  collections: $($collectionsNow.Count)"
Write-Host "  email confirmed: $($final.user.emailConfirmed)"
if (-not $final.user.emailConfirmed) {
    Write-Warning 'Email is not confirmed; the client may refuse sign-in until it is.'
}
