Play changelogs are named after the version code: `<versionCode>.txt`.
The workflow publishes the app version from the tag; run
`grep -o 'versionCode [0-9]*'` on the build log, or read the AAB with
`bundletool dump manifest`, then create the matching file here, e.g. `8694300.txt`.
