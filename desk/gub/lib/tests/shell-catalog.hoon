::  tests/shell-catalog: curated Recommended app catalog, metadata,
::  lookup, boot-prefix matching, and /desks/stock JSON serialization.
::
/<  test     /lib/test.hoon
/<  catalog  /lib/shell/catalog.hoon
%-  run-tests:test
!>
|%
::  +test-default-repos-curated: catalog is prepopulated with working
::  default apps, unique names, and non-empty UI metadata.
::
++  test-default-repos-curated
  |.  ^-  tang
  =/  repos=(list stock-entry:catalog)  default-repos:catalog
  =/  names=(list @t)  (turn repos stock-name:catalog)
  =/  uniq=(set @t)    (silt names)
  =/  all-rich=?
    %+  levy  repos
    |=  e=stock-entry:catalog
    ?&  !=('' name.e)
        !=('' title.e)
        !=('' info.e)
        !=('' category.e)
        !=('' color.e)
        !=('' href.e)
        !=('' repo.e)
        !=('' ref.e)
        (is-installable:catalog e)
    ==
  =/  has-boot=?
    (lien repos |=(e=stock-entry:catalog =(%boot setup.e)))
  =/  has-offer=?
    (lien repos |=(e=stock-entry:catalog =(%offer setup.e)))
  ;:  weld
    (expect-eq:test !>(%.y) !>((gte (lent repos) 6)))
    (expect-eq:test !>((lent names)) !>(~(wyt in uniq)))
    (expect-eq:test !>(%.y) !>(all-rich))
    (expect-eq:test !>(%.y) !>(has-boot))
    (expect-eq:test !>(%.y) !>(has-offer))
  ==
::  +test-find-stock: lookup returns curated entries and ~ for unknown
::
++  test-find-stock
  |.  ^-  tang
  =/  lat=(unit stock-entry:catalog)  (find-stock:catalog 'lattice')
  =/  gws=(unit stock-entry:catalog)  (find-stock:catalog 'gw-suite')
  =/  bad=(unit stock-entry:catalog)  (find-stock:catalog 'does-not-exist')
  ;:  weld
    (expect-eq:test !>(%.y) !>(?=(^ lat)))
    (expect-eq:test !>(%.y) !>(?=(^ gws)))
    (expect-eq:test !>(`(unit stock-entry:catalog)`~) !>(bad))
    (expect-eq:test !>(`@t`'Lattice') !>(?~(lat '' title.u.lat)))
    (expect-eq:test !>(`setup:catalog`%boot) !>(?~(lat %offer setup.u.lat)))
    (expect-eq:test !>(`@t`'Groundwire Suite') !>(?~(gws '' title.u.gws)))
    (expect-eq:test !>(`setup:catalog`%offer) !>(?~(gws %boot setup.u.gws)))
  ==
::  +test-stock-item-json: JSON includes legacy fields plus rich UI metadata
::
++  test-stock-item-json
  |.  ^-  tang
  =/  lat=stock-entry:catalog  (need (find-stock:catalog 'lattice'))
  =/  gws=stock-entry:catalog  (need (find-stock:catalog 'gw-suite'))
  =/  jlat=json  (stock-item-json:catalog lat %.y)
  =/  jgws=json  (stock-item-json:catalog gws %.n)
  =/  get
    |=  [j=json k=@t]
    ^-  (unit json)
    ?.  ?=([%o *] j)  ~
    (~(get by p.j) k)
  ;:  weld
    (expect-eq:test !>(`json`s+'lattice') !>((fall (get jlat 'name') *json)))
    (expect-eq:test !>(`json`s+'Lattice') !>((fall (get jlat 'title') *json)))
    (expect-eq:test !>(`json`s+'Knowledge') !>((fall (get jlat 'category') *json)))
    (expect-eq:test !>(`json`s+'#4c51bf') !>((fall (get jlat 'color') *json)))
    (expect-eq:test !>(`json`s+'/apps/lattice/rune') !>((fall (get jlat 'href') *json)))
    (expect-eq:test !>(`json`s+'published') !>((fall (get jlat 'kind') *json)))
    (expect-eq:test !>(`json`b+%.y) !>((fall (get jlat 'synced') *json)))
    (expect-eq:test !>(`json`s+'boot') !>((fall (get jlat 'setup') *json)))
    (expect-eq:test !>(`json`s+'gw-suite') !>((fall (get jgws 'name') *json)))
    (expect-eq:test !>(`json`s+'Bitcoin & Web') !>((fall (get jgws 'category') *json)))
    (expect-eq:test !>(`json`s+'github') !>((fall (get jgws 'kind') *json)))
    (expect-eq:test !>(`json`b+%.n) !>((fall (get jgws 'synced') *json)))
    (expect-eq:test !>(`json`s+'offer') !>((fall (get jgws 'setup') *json)))
  ==
::  +test-under-boot-entry: matches %boot desks, rejects %offer and others
::
++  test-under-boot-entry
  |.  ^-  tang
  ;:  weld
    %+  expect-eq:test  !>(%.y)
    !>((under-boot-entry:catalog '/apps/shell/desks/lattice.desk/desk/data/lattice.lattice_app'))
    %+  expect-eq:test  !>(%.y)
    !>((under-boot-entry:catalog '/apps/shell/desks/armillary.desk/desk/data/armillary.armillary_app'))
    %+  expect-eq:test  !>(%.n)
    !>((under-boot-entry:catalog '/apps/shell/desks/gw-suite.desk/desk/data/wallet.wallet_app'))
    %+  expect-eq:test  !>(%.n)
    !>((under-boot-entry:catalog '/apps/shell/desks/custom.desk/desk/data/foo'))
    %+  expect-eq:test  !>(%.n)
    !>((under-boot-entry:catalog '/apps/lattice'))
  ==
::  +test-deploy-json-and-installable: %clay is excluded from Recommended
::
++  test-deploy-json-and-installable
  |.  ^-  tang
  =/  clay-entry=stock-entry:catalog
    :*  %github
        'grubbery'  'Grubbery'  'Kernel'  'System'  '#7a5ac0'  '/'
        'gwbtc/grubbery'  'develop'  [%clay %grubbery 'desk']  %boot
    ==
  ;:  weld
    (expect-eq:test !>(%.n) !>((is-installable:catalog clay-entry)))
    %+  expect-eq:test
      !>((pairs:enjs:format ~[['kind' s+'clay'] ['desk' s+'grubbery'] ['dir' s+'desk']]))
    !>((deploy-json:catalog deploy.clay-entry))
  ==
--
