::  tests/shell-distributor: dynamic %published app distributor resolution
::  for multi-tier relays (~ricsul-bilwyt -> relay publisher -> fleet).
::
/<  test  /lib/test.hoon
/<  dist  /lib/shell/distributor.hoon
%-  run-tests:test
!>
|%
::  +test-origin-stays-origin: the default origin ship always resolves to itself
::
++  test-origin-stays-origin
  |.  ^-  tang
  =/  sources=(map desk [ship desk])
    (my ~[[%grubbery [~nec %grubbery]]])
  %+  expect-eq:test
    !>(`@p`~ricsul-bilwyt)
  !>((resolve-distributor:dist ~ricsul-bilwyt ~ricsul-bilwyt `sources ~))
::  +test-relay-follows-upstream: relay tracking %grubbery from origin follows origin
::
++  test-relay-follows-upstream
  |.  ^-  tang
  =/  sources=(map desk [ship desk])
    (my ~[[%grubbery [~ricsul-bilwyt %grubbery]] [%base [~bus %base]]])
  %+  expect-eq:test
    !>(`@p`~ricsul-bilwyt)
  !>((resolve-distributor:dist ~wes ~ricsul-bilwyt `sources ~))
::  +test-fleet-follows-relay: fleet ship tracking %grubbery from relay follows relay
::
++  test-fleet-follows-relay
  |.  ^-  tang
  =/  relay=@p  ~navpur-fosdul-tirryn-widdus--dacreb-mossel-bosdur-daplyd
  =/  comet=@p  ~lonpel-nodrud-bosset-sabsub--foswyx-sicmeb-hilpyl-daplyd
  =/  sources=(map desk [ship desk])
    (my ~[[%grubbery [relay %grubbery]]])
  ;:  weld
    %+  expect-eq:test
      !>(`@p`relay)
    !>((resolve-distributor:dist comet ~ricsul-bilwyt `sources ~))
    %+  expect-eq:test
      !>(`@t`'~navpur-fosdul-tirryn-widdus--dacreb-mossel-bosdur-daplyd/apps/shell/desks/lattice.desk/desk/code')
    !>((desk-source:dist relay 'lattice'))
  ==
::  +test-kiln-beats-held: active Kiln source takes precedence over stale update-held.json
::
++  test-kiln-beats-held
  |.  ^-  tang
  =/  sources=(map desk [ship desk])
    (my ~[[%grubbery [~bud %grubbery]]])
  =/  held=(map @t json)
    %-  my
    :~  :-  'grubbery'
        (pairs:enjs:format ~[['ship' s+'~nec'] ['desk' s+'grubbery']])
    ==
  %+  expect-eq:test
    !>(`(unit @p)``~bud)
  !>((resolve-tracked:dist ~zod ~ricsul-bilwyt `sources held))
::  +test-held-source-preserved: update-window pause preserves relay from update-held.json
::
++  test-held-source-preserved
  |.  ^-  tang
  =/  relay=@p  ~nec
  =/  held=(map @t json)
    %-  my
    :~  :-  'grubbery'
        (pairs:enjs:format ~[['ship' s+(scot %p relay)] ['desk' s+'grubbery']])
    ==
  =/  empty-sources=(map desk [ship desk])  ~
  %+  expect-eq:test
    !>(`(unit @p)``relay)
  !>((resolve-tracked:dist ~zod ~ricsul-bilwyt `empty-sources held))
::  +test-held-self-and-malformed: held naming our ship or malformed JSON is ignored
::
++  test-held-self-and-malformed
  |.  ^-  tang
  =/  empty-sources=(map desk [ship desk])  ~
  =/  held-self=(map @t json)
    (my ~[['grubbery' (pairs:enjs:format ~[['ship' s+'~zod'] ['desk' s+'grubbery']])]])
  =/  held-bad-ship=(map @t json)
    (my ~[['grubbery' (pairs:enjs:format ~[['ship' s+'not-a-ship'] ['desk' s+'grubbery']])]])
  =/  held-non-obj=(map @t json)
    (my ~[['grubbery' s+'~nec']])
  ;:  weld
    (expect-eq:test !>(`(unit @p)`~) !>((resolve-tracked:dist ~zod ~ricsul-bilwyt `empty-sources held-self)))
    (expect-eq:test !>(`(unit @p)`~) !>((resolve-tracked:dist ~zod ~ricsul-bilwyt `empty-sources held-bad-ship)))
    (expect-eq:test !>(`(unit @p)`~) !>((resolve-tracked:dist ~zod ~ricsul-bilwyt `empty-sources held-non-obj)))
  ==
::  +test-self-source-falls-back: local |install our %grubbery returns ~ for tracked and default for distributor
::
++  test-self-source-falls-back
  |.  ^-  tang
  =/  sources=(map desk [ship desk])
    (my ~[[%grubbery [~zod %grubbery]]])
  ;:  weld
    (expect-eq:test !>(`(unit @p)`~) !>((resolve-tracked:dist ~zod ~ricsul-bilwyt `sources ~)))
    (expect-eq:test !>(`@p`~ricsul-bilwyt) !>((resolve-distributor:dist ~zod ~ricsul-bilwyt `sources ~)))
  ==
::  +test-malformed-scry-falls-back: bad or missing kiln scry never crashes
::
++  test-malformed-scry-falls-back
  |.  ^-  tang
  ;:  weld
    (expect-eq:test !>(`@p`~ricsul-bilwyt) !>((resolve-distributor:dist ~zod ~ricsul-bilwyt ~ ~)))
    (expect-eq:test !>(`@p`~ricsul-bilwyt) !>((resolve-distributor:dist ~zod ~ricsul-bilwyt `[%not-a-map 42] ~)))
  ==
::  +test-pick-desk-source-preserves-relay-on-pause: manual |pause keeps existing relay source
::
++  test-pick-desk-source-preserves-relay-on-pause
  |.  ^-  tang
  =/  relay-src=@t  '~nec/apps/shell/desks/lattice.desk/desk/code'
  =/  forge-src=@t  '@forge/repos/lattice.git_repo/data/tree/code'
  =/  origin-src=@t  '~ricsul-bilwyt/apps/shell/desks/lattice.desk/desk/code'
  =/  new-relay-src=@t  '~bud/apps/shell/desks/lattice.desk/desk/code'
  ;:  weld
    ::  untracked + existing remote ship source -> preserve existing relay
    (expect-eq:test !>(relay-src) !>((pick-desk-source:dist ~ricsul-bilwyt ~ relay-src 'lattice')))
    ::  untracked + empty source -> fall back to default origin
    (expect-eq:test !>(origin-src) !>((pick-desk-source:dist ~ricsul-bilwyt ~ '' 'lattice')))
    ::  untracked + legacy forge source -> fall back to default origin
    (expect-eq:test !>(origin-src) !>((pick-desk-source:dist ~ricsul-bilwyt ~ forge-src 'lattice')))
    ::  active tracked relay -> move from old relay or forge to new relay
    (expect-eq:test !>(new-relay-src) !>((pick-desk-source:dist ~ricsul-bilwyt `~bud relay-src 'lattice')))
    (expect-eq:test !>(new-relay-src) !>((pick-desk-source:dist ~ricsul-bilwyt `~bud forge-src 'lattice')))
  ==
--
