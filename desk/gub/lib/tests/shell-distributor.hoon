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
    !>(`@p`relay)
  !>((resolve-distributor:dist ~zod ~ricsul-bilwyt `empty-sources held))
::  +test-self-source-falls-back: local |install our %grubbery falls back to default
::
++  test-self-source-falls-back
  |.  ^-  tang
  =/  sources=(map desk [ship desk])
    (my ~[[%grubbery [~zod %grubbery]]])
  %+  expect-eq:test
    !>(`@p`~ricsul-bilwyt)
  !>((resolve-distributor:dist ~zod ~ricsul-bilwyt `sources ~))
::  +test-malformed-scry-falls-back: bad or missing kiln scry never crashes
::
++  test-malformed-scry-falls-back
  |.  ^-  tang
  ;:  weld
    %+  expect-eq:test
      !>(`@p`~ricsul-bilwyt)
    !>((resolve-distributor:dist ~zod ~ricsul-bilwyt ~ ~))
    %+  expect-eq:test
      !>(`@p`~ricsul-bilwyt)
    !>((resolve-distributor:dist ~zod ~ricsul-bilwyt `[%not-a-map 42] ~))
  ==
--
