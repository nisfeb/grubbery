::  tests/sandbox-fs: Option A interim security boundary regression suite.
::
::  Verifies that AI filesystem MCP operations are strictly scoped to
::  /apps/ai-apps and explicitly reject out-of-sandbox paths, path
::  traversal/encoding tricks, wallet/gevulot/seed/secret paths, governance
::  files, executable Hoon/sig files, non-sandbox tools, oversized writes,
::  and secret token leakage.
::
/<  test  /lib/test.hoon
/<  sfs   /lib/tool-bundle/sandbox-fs.hoon
%-  run-tests:test
!>
|%
++  is-denied
  |*  r=(each * @t)
  ^-  ?
  ?=(%| -.r)
++  is-allowed
  |*  r=(each * @t)
  ^-  ?
  ?=(%& -.r)
++  has-word
  |=  [r=(each * @t) w=tape]
  ^-  ?
  ?.  ?=(%| -.r)  |
  ?=(^ (find w (trip p.r)))
::  +test-valid-sandbox-paths: legitimate /apps/ai-apps paths pass
::
++  test-valid-sandbox-paths
  |.  ^-  tang
  ;:  weld
    (expect:test !>((is-allowed (validate-dir-path:sfs '/apps/ai-apps'))))
    (expect:test !>((is-allowed (validate-dir-path:sfs '/apps/ai-apps/'))))
    (expect:test !>((is-allowed (validate-dir-path:sfs '/apps/ai-apps/pomodoro-timer'))))
    (expect:test !>((is-allowed (validate-dir-path:sfs '/apps/ai-apps/pomodoro-timer/assets'))))
    (expect-eq:test !>(`(each path @t)`[%& /apps/'ai-apps'/pomodoro]) !>((validate-sub-path:sfs '/apps/ai-apps/pomodoro')))
    (expect:test !>((is-allowed (validate-file-rail:sfs '/apps/ai-apps/pomodoro' 'index.html' &))))
    (expect:test !>((is-allowed (validate-file-rail:sfs '/apps/ai-apps/pomodoro' 'style.css' &))))
    (expect:test !>((is-allowed (validate-file-rail:sfs '/apps/ai-apps/pomodoro' 'app.js' &))))
    (expect:test !>((is-allowed (validate-file-rail:sfs '/apps/ai-apps/pomodoro' 'manifest.json' &))))
    (expect:test !>((is-allowed (validate-file-rail:sfs '/apps/ai-apps/pomodoro/assets' 'icon.svg' &))))
    (expect-eq:test !>(`(unit @ta)`[~ %pomodoro]) !>((app-slug-of-path:sfs /apps/'ai-apps'/pomodoro/assets)))
    (expect-eq:test !>(`(unit @ta)`~) !>((app-slug-of-path:sfs /apps/'ai-apps')))
  ==
::  +test-reject-out-of-sandbox: every path outside /apps/ai-apps is rejected
::
++  test-reject-out-of-sandbox
  |.  ^-  tang
  ;:  weld
    (expect:test !>((is-denied (validate-dir-path:sfs '/'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/shell'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/grubbery'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/armillary'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/lattice'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/calendar'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/sys'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/sys/eyre'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/code'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/lib'))))
    ::  prefix confusion attacks MUST fail
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/ai-apps-evil'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/ai-apps2'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/ai-apps.other'))))
    ::  root cannot be deleted/moved or written directly as a file
    (expect:test !>((is-denied (validate-sub-path:sfs '/apps/ai-apps'))))
    (expect:test !>((is-denied (validate-sub-path:sfs '/apps/ai-apps/'))))
    (expect:test !>((is-denied (validate-file-rail:sfs '/apps/ai-apps' 'index.html' &))))
  ==
::  +test-reject-wallet-gevulot-secrets: explicit wallet, key, and seed-phrase blocks
::
++  test-reject-wallet-gevulot-secrets
  |.  ^-  tang
  =/  cases=(list @t)
    :~  '/apps/wallet'
        '/apps/wallet.wallet_app'
        '/apps/wallet/seed.json'
        '/apps/wallet-btc/keys'
        '/apps/gevulot'
        '/apps/gevulot.gevulot_app'
        '/apps/gevulot/state'
        '/apps/shell/desks/wallet.desk/desk/data/wallet'
        '/apps/shell/desks/gevulot.desk/desk/data/gevulot'
        '/apps/nebula'
        '/apps/groundwire'
        '/sys/jael'
        '/sys/jael/private-keys'
        '/apps/ai-apps/wallet'
        '/apps/ai-apps/my-wallet-clone'
        '/apps/ai-apps/gevulot-tool'
        '/apps/ai-apps/demo/seed'
        '/apps/ai-apps/demo/mnemonic'
        '/apps/ai-apps/demo/secrets'
        '/apps/ai-apps/demo/private-key'
        '/apps/ai-apps/demo/xprv-backup'
        '/apps/ai-apps/demo/keystore'
        '/apps/ai-apps/demo/Wallet'
    ==
  %+  roll  cases
  |=  [p=@t acc=tang]
  =/  r=(each path @t)  (validate-dir-path:sfs p)
  :(weld acc (expect:test !>((is-denied r))) (expect:test !>((has-word r "wallet, key, seed-phrase, and secret"))))
::  +test-reject-traversal-and-encoding: traversal, backslash, encoding, dotfiles
::
++  test-reject-traversal-and-encoding
  |.  ^-  tang
  ;:  weld
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/ai-apps/../wallet'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/ai-apps/app1/../../apps/wallet'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/ai-apps/app1/..'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/ai-apps/./app1'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/ai-apps//app1'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/ai-apps/%2e%2e/wallet'))))
    (expect:test !>((is-denied (validate-dir-path:sfs (crip "/apps/ai-apps/app1\\..\\wallet")))))
    (expect:test !>((is-denied (validate-dir-path:sfs 'apps/ai-apps/app1'))))
    (expect:test !>((is-denied (validate-dir-path:sfs 'file:///apps/ai-apps/app1'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/ai-apps/app1?foo=bar'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/ai-apps/app1#frag'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/ai-apps/app1/a/b/c/d/e/f/g'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/ai-apps/~zod'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/ai-apps/AppUpper'))))
    (expect:test !>((is-denied (validate-dir-path:sfs '/apps/ai-apps/bad space'))))
    (expect:test !>((is-denied (validate-dir-path:sfs (cat 3 '/apps/ai-apps/a' (lsh [3 1] 'b'))))))
    (expect:test !>((is-denied (validate-dir-path:sfs (rap 3 '/apps/ai-apps/a' `@t`1 'b' ~)))))
  ==
::  +test-reject-governance-and-exec-files: block weir.json, .env, .hoon, .sig
::
++  test-reject-governance-and-exec-files
  |.  ^-  tang
  ;:  weld
    (expect:test !>((is-denied (validate-file-rail:sfs '/apps/ai-apps/demo' 'weir.json' &))))
    (expect:test !>((is-denied (validate-file-rail:sfs '/apps/ai-apps/demo' 'link.json' &))))
    (expect:test !>((is-denied (validate-file-rail:sfs '/apps/ai-apps/demo' 'grant.json' &))))
    (expect:test !>((is-denied (validate-file-rail:sfs '/apps/ai-apps/demo' 'groups.json' &))))
    (expect:test !>((is-denied (validate-file-rail:sfs '/apps/ai-apps/demo' 'auth.json' &))))
    (expect:test !>((is-denied (validate-file-rail:sfs '/apps/ai-apps/demo' '.env' &))))
    (expect:test !>((is-denied (validate-file-rail:sfs '/apps/ai-apps/demo' 'seed.txt' &))))
    (expect:test !>((is-denied (validate-file-rail:sfs '/apps/ai-apps/demo' 'private_key.json' &))))
    (expect:test !>((is-denied (validate-file-rail:sfs '/apps/ai-apps/demo' 'evil.hoon' &))))
    (expect:test !>((is-denied (validate-file-rail:sfs '/apps/ai-apps/demo' 'main.sig' &))))
    (expect:test !>((is-denied (validate-file-rail:sfs '/apps/ai-apps/demo' 'run.sh' &))))
    (expect:test !>((is-denied (validate-file-rail:sfs '/apps/ai-apps/demo' '../escape.html' &))))
    (expect:test !>((is-denied (validate-file-rail:sfs '/apps/ai-apps/demo' 'sub/index.html' &))))
    (expect:test !>((is-denied (validate-file-rail:sfs '/apps/ai-apps/demo' 'binary.bin' &))))
  ==
::  +test-validate-tool-args-gateway: allowlist + path enforcement across all tools
::
++  test-validate-tool-args-gateway
  |.  ^-  tang
  =/  m-ok=(map @t json)
    (malt ~[['path' s+'/apps/ai-apps/todo'] ['name' s+'index.html'] ['content' s+'<h1>Hi</h1>']])
  =/  m-wal=(map @t json)
    (malt ~[['path' s+'/apps/wallet'] ['name' s+'seed.json']])
  =/  m-gev=(map @t json)
    (malt ~[['path' s+'/apps/gevulot']])
  =/  m-esc=(map @t json)
    (malt ~[['from' s+'/apps/ai-apps/todo'] ['to' s+'/apps/shell/pwn']])
  =/  m-root=(map @t json)
    (malt ~[['path' s+'/apps/ai-apps']])
  =/  m-copy-bad=(map @t json)
    (malt ~[['src_path' s+'/apps/wallet'] ['src_name' s+'keys.json'] ['dst_path' s+'/apps/ai-apps/todo']])
  =/  m-big=(map @t json)
    (malt ~[['path' s+'/apps/ai-apps/todo'] ['name' s+'index.html'] ['content' s+(crip (reap 262.145 'a'))]])
  ;:  weld
    ::  non-sandbox tools are unconditionally rejected
    (expect:test !>((is-denied (validate-tool-args:sfs 'browse' (malt ~[['path' s+'/apps/ai-apps']])))))
    (expect:test !>((is-denied (validate-tool-args:sfs 'read_grub' m-wal))))
    (expect:test !>((is-denied (validate-tool-args:sfs 'write_grub' m-ok))))
    (expect:test !>((is-denied (validate-tool-args:sfs 'eval' ~))))
    (expect:test !>((is-denied (validate-tool-args:sfs 'run_dojo' ~))))
    (expect:test !>((is-denied (validate-tool-args:sfs 'call_tool' ~))))
    (expect:test !>((is-denied (validate-tool-args:sfs 'wallet/send' ~))))
    ::  valid sandbox tool calls succeed and return slug
    (expect-eq:test !>(`(each (unit @ta) @t)`[%& `%todo]) !>((validate-tool-args:sfs 'sandbox_write' m-ok)))
    (expect-eq:test !>(`(each (unit @ta) @t)`[%& ~]) !>((validate-tool-args:sfs 'sandbox_list_apps' ~)))
    (expect-eq:test !>(`(each (unit @ta) @t)`[%& ~]) !>((validate-tool-args:sfs 'sandbox_browse' m-root)))
    (expect-eq:test !>(`(each (unit @ta) @t)`[%& `%pomodoro]) !>((validate-tool-args:sfs 'sandbox_create_folder' (malt ~[['path' s+'/apps/ai-apps'] ['name' s+'pomodoro']]))))
    ::  out-of-sandbox / wallet / gevulot / root-delete / oversized writes fail
    (expect:test !>((is-denied (validate-tool-args:sfs 'sandbox_read' m-wal))))
    (expect:test !>((is-denied (validate-tool-args:sfs 'sandbox_browse' m-gev))))
    (expect:test !>((is-denied (validate-tool-args:sfs 'sandbox_move' m-esc))))
    (expect:test !>((is-denied (validate-tool-args:sfs 'sandbox_delete_folder' m-root))))
    (expect:test !>((is-denied (validate-tool-args:sfs 'sandbox_copy' m-copy-bad))))
    (expect:test !>((is-denied (validate-tool-args:sfs 'sandbox_write' m-big))))
    ::  nested create_folder and move cannot create a non-slug top-level folder (M1)
    (expect:test !>((is-denied (validate-tool-args:sfs 'sandbox_create_folder' (malt ~[['path' s+'/apps/ai-apps/bad_slug'] ['name' s+'sub']])))))
    (expect:test !>((is-denied (validate-tool-args:sfs 'sandbox_create_folder' (malt ~[['path' s+'/apps/ai-apps/foo.bar_app'] ['name' s+'sub']])))))
    (expect:test !>((is-denied (validate-tool-args:sfs 'sandbox_move' (malt ~[['from' s+'/apps/ai-apps/todo'] ['to' s+'/apps/ai-apps/bad_slug/sub']])))))
    (expect:test !>((is-denied (validate-tool-args:sfs 'sandbox_move' (malt ~[['from' s+'/apps/wallet/keys'] ['to' s+'/apps/ai-apps/todo/keys.json']])))))
    ::  reserved slugs api and raw are rejected
    (expect:test !>((is-denied (validate-slug:sfs 'api'))))
    (expect:test !>((is-denied (validate-slug:sfs 'raw'))))
    ::  manifest entry validation rejects traversal and non-HTML files
    (expect-eq:test !>(`(unit @ta)`[~ %'index.html']) !>((validate-manifest-entry:sfs 'index.html')))
    (expect-eq:test !>(`(unit @ta)`~) !>((validate-manifest-entry:sfs '../../grubbery/permits')))
    (expect-eq:test !>(`(unit @ta)`~) !>((validate-manifest-entry:sfs 'javascript:alert(1)')))
    (expect-eq:test !>(`(unit @ta)`~) !>((validate-manifest-entry:sfs 'evil.hoon')))
  ==
::  +test-scrub-secrets: redacts real xprv/sk-or/Bearer tokens without
::  corrupting ordinary words like .task-item, desk-bar, mask-box, ask-btn
::
++  test-scrub-secrets
  |.  ^-  tang
  =/  raw=@t  'key=xprv9s21ZrQH143K3QTDL4LXw2F7HEK3wJUD2nW2nRk4stbPy6cq3jPPqjiChkVvvNKmPGJxWUtg6LnF5kejMRNNU3TGtRBeJgk33yuGBxrMPHi and sk-or-v1-abc123def456789 and sk-1234567890abcdef1234567890abcdef and Bearer abc+def/ghi==1234 ok'
  =/  cleaned=tape  (trip (scrub-secrets:sfs raw))
  =/  benign=@t  '.task-item { color: red; } .desk-bar {} .mask-box {} .ask-btn {} const h = "Bearer " + tok;'
  ;:  weld
    (expect:test !>(?=(~ (find "xprv9s21" cleaned))))
    (expect:test !>(?=(~ (find "sk-or-v1-abc123" cleaned))))
    (expect:test !>(?=(~ (find "sk-1234567890abcdef" cleaned))))
    (expect:test !>(?=(~ (find "abc+def/ghi==1234" cleaned))))
    (expect:test !>(?=(^ (find "[REDACTED]" cleaned))))
    (expect:test !>(?=(^ (find " ok" cleaned))))
    ::  benign identifiers MUST survive untouched (H4)
    (expect-eq:test !>(benign) !>((scrub-secrets:sfs benign)))
  ==
--
