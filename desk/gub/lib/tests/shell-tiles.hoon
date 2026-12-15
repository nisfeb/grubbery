/<  test   /lib/test.hoon
/<  tiles  /lib/shell/tiles.hoon
::  tests for +bare-slug and +normalize-kind in lib/shell/tiles
::
%-  run-tests:test
!>
|%
::  +test-bare-slug: strips desk prefixes and file/nexus extensions
::
++  test-bare-slug
  |.  ^-  tang
  ;:  weld
    (expect-eq:test !>(%trunk) !>((bare-slug:tiles %trunk)))
    (expect-eq:test !>(%trunk) !>((bare-slug:tiles 'trunk.json')))
    (expect-eq:test !>(%trunk) !>((bare-slug:tiles 'gw-suite/trunk.json')))
    (expect-eq:test !>(%gabulote) !>((bare-slug:tiles 'gw-suite/gabulote.json')))
    (expect-eq:test !>(%nebulot) !>((bare-slug:tiles 'a/b/nebulot.json')))
    (expect-eq:test !>(%forge) !>((bare-slug:tiles 'forge.git_forge')))
    (expect-eq:test !>('') !>((bare-slug:tiles '')))
    (expect-eq:test !>('') !>((bare-slug:tiles 'gw-suite/')))
  ==
::  +test-infra-desks-route-to-utilities: foundational desks always land in utility
::
++  test-infra-desks-route-to-utilities
  |.  ^-  tang
  ;:  weld
    (expect-eq:test !>('utility') !>((normalize-kind:tiles %trunk 'app')))
    (expect-eq:test !>('utility') !>((normalize-kind:tiles %gevolut 'app')))
    (expect-eq:test !>('utility') !>((normalize-kind:tiles %nebula 'app')))
    (expect-eq:test !>('utility') !>((normalize-kind:tiles %nebulot 'app')))
    (expect-eq:test !>('utility') !>((normalize-kind:tiles %gabulote 'app')))
    (expect-eq:test !>('utility') !>((normalize-kind:tiles %gw-btc 'app')))
    (expect-eq:test !>('utility') !>((normalize-kind:tiles %forge 'app')))
    (expect-eq:test !>('utility') !>((normalize-kind:tiles 'gw-suite/trunk.json' '')))
    (expect-eq:test !>('utility') !>((normalize-kind:tiles 'gw-suite/gevolut.json' 'app')))
    (expect-eq:test !>('utility') !>((normalize-kind:tiles 'gw-suite/gabulote.json' 'app')))
  ==
::  +test-explicit-utility-kinds: utility synonyms all normalize to utility
::
++  test-explicit-utility-kinds
  |.  ^-  tang
  ;:  weld
    (expect-eq:test !>('utility') !>((normalize-kind:tiles %custom 'utility')))
    (expect-eq:test !>('utility') !>((normalize-kind:tiles %custom 'infra')))
    (expect-eq:test !>('utility') !>((normalize-kind:tiles %custom 'infrastructure')))
    (expect-eq:test !>('utility') !>((normalize-kind:tiles %custom 'system')))
    (expect-eq:test !>('utility') !>((normalize-kind:tiles %custom 'boiler-room')))
  ==
::  +test-primary-apps-stay-in-apps: explicit app, omitted, and legacy other stay in app
::
++  test-primary-apps-stay-in-apps
  |.  ^-  tang
  ;:  weld
    (expect-eq:test !>('app') !>((normalize-kind:tiles %calendar 'app')))
    (expect-eq:test !>('app') !>((normalize-kind:tiles %orrery 'app')))
    (expect-eq:test !>('app') !>((normalize-kind:tiles %lattice '')))
    (expect-eq:test !>('app') !>((normalize-kind:tiles 'auspex.json' '')))
    (expect-eq:test !>('app') !>((normalize-kind:tiles %furum 'other')))
    (expect-eq:test !>('app') !>((normalize-kind:tiles %groups 'app')))
    (expect-eq:test !>('app') !>((normalize-kind:tiles 'gw-suite/wallet.json' '')))
    ::  a terminal is something you open to do work, like the explorer
    ::  beside it, so it is reached from Apps and declares its own kind
    (expect-eq:test !>('app') !>((normalize-kind:tiles %webterm '')))
    (expect-eq:test !>('app') !>((normalize-kind:tiles %terminal '')))
    (expect-eq:test !>('experiment') !>((normalize-kind:tiles %lab 'experiment')))
  ==
::  +test-tile-vis-and-suspended-defaults: suspended apps default hidden and respect overrides
::
++  test-tile-vis-and-suspended-defaults
  |.  ^-  tang
  =/  legacy=tile-vis:tiles
    (parse-tile-vis:tiles `[%a ~[s+'old-hidden']])
  =/  unhid=tile-vis:tiles
    (set-tile-vis:tiles legacy 'groups' %.n)
  =/  rehid=tile-vis:tiles
    (set-tile-vis:tiles unhid 'groups' %.y)
  =/  roundtrip=tile-vis:tiles
    (parse-tile-vis:tiles `(encode-tile-vis:tiles unhid))
  ;:  weld
    ::  suspended app with no override defaults to hidden
    (expect-eq:test !>(%.y) !>((is-tile-hidden:tiles legacy 'groups' %.y)))
    ::  live app with no override defaults to visible
    (expect-eq:test !>(%.n) !>((is-tile-hidden:tiles legacy 'groups' %.n)))
    ::  legacy hidden tile stays hidden
    (expect-eq:test !>(%.y) !>((is-tile-hidden:tiles legacy 'old-hidden' %.n)))
    ::  explicit unhide overrides suspended default and round-trips through JSON
    (expect-eq:test !>(%.n) !>((is-tile-hidden:tiles unhid 'groups' %.y)))
    (expect-eq:test !>(%.n) !>((is-tile-hidden:tiles roundtrip 'groups' %.y)))
    (expect-eq:test !>(%.y) !>((is-tile-hidden:tiles roundtrip 'old-hidden' %.n)))
    ::  re-hiding puts it back in hide
    (expect-eq:test !>(%.y) !>((is-tile-hidden:tiles rehid 'groups' %.y)))
  ==
::  +test-suspended-from-pikes: %dead and %held desks are suspended, %live are not
::
++  test-suspended-from-pikes
  |.  ^-  tang
  =/  pikes=(map desk [(unit [ship desk]) @uv zest:clay (set weft)])
    %-  my
    :~  [%groups [~ 0v1 %dead ~]]
        [%talk [~ 0v2 %held ~]]
        [%landscape [~ 0v3 %live ~]]
    ==
  =/  susp=(set desk)  (suspended-from-pikes:tiles pikes)
  ;:  weld
    (expect-eq:test !>(%.y) !>((~(has in susp) %groups)))
    (expect-eq:test !>(%.y) !>((~(has in susp) %talk)))
    (expect-eq:test !>(%.n) !>((~(has in susp) %landscape)))
    (expect-eq:test !>(~) !>((suspended-from-pikes:tiles 'malformed')))
  ==
--
