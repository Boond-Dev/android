const js = require('@eslint/js')
const reactPlugin = require('eslint-plugin-react')
const reactHooks = require('eslint-plugin-react-hooks')
const globals = require('globals')

module.exports = [
    js.configs.recommended,
    reactPlugin.configs.flat.recommended,
    reactHooks.configs.flat.recommended,
    {
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            globals: {
                ...globals.browser,
                ...globals.es2021,
                //metro provides commonjs (require() for assets) and process at runtime
                ...globals.commonjs,
                process: 'readonly',
                //react native runtime global (development builds)
                __DEV__: 'readonly',
                //compile-time define, injected by babel-plugin-transform-define
                RAINDROP_ENVIRONMENT: 'readonly'
            }
        },
        settings: {
            react: { version: 'detect' }
        },
        rules: {
            'react/jsx-uses-react': 'off',
            'react/react-in-jsx-scope': 'off',
            'react/display-name': 'off',
            'react/prop-types': 'off',
            //warnings, not errors: dead code shows up without blocking a build
            'no-unused-vars': ['warn', { args: 'none', varsIgnorePattern: '^_', caughtErrors: 'none' }],
            'no-empty': ['error', { allowEmptyCatch: true }]
        }
    },
    {
        //tooling files at the root and in scripts/ run on node
        files: ['*.js', 'scripts/**/*.js'],
        languageOptions: {
            globals: globals.node
        }
    }
]
