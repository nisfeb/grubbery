::  lib/shell/catalog: curated Recommended app catalog for the shell.
::
::    Holds the distribution's default-repos list, metadata (title,
::    human description, category, brand color, open route), lookup,
::    boot-prefix matching, and JSON serialization for /desks/stock.
::
|%
::  how a github entry's checkout becomes live code, which is also what
::  its build chat's repo_deploy tool does after a commit:
::    %desk       a /desk follows the tree's /code and deploys when its
::                code/version.json is bumped (the stock app path)
::    %published  an app this distribution publishes: the origin ship
::                (~ricsul-bilwyt) mirrors it like %desk, and every other ship
::                follows its %grubbery Kiln publisher's desk cross-ship
::                (+desk-source:dist-lib, verified via +relay-serves-desk and
::                falling back to ~ricsul-bilwyt), so no follower talks to
::                github and relay publishers can serve shared apps downstream
::    %clay       the tree's <dir> IS a Clay desk: deploying commits it into
::                the named desk, the way a Unix |commit does (the kernel)
::
+$  deploy-spec
  $%  [%desk ~]
      [%published ~]
      [%clay desk=@tas dir=@t]
  ==
::  how a stock entry comes to be on a ship:
::    %boot   the shell sets it up when the ship boots, and the apps it
::            brings are granted what they ask: installing the ship was the
::            decision. The grants are ordinary grants, shown on the permits
::            page and narrowed or dropped there like any other.
::    %offer  listed under Recommended. Installed when the user asks, and
::            its apps ask for their permissions like any other install.
::
+$  setup  ?(%boot %offer)
+$  stock-entry
  $%  $:  %github
          name=@t
          title=@t
          info=@t
          category=@t
          color=@t
          href=@t
          repo=@t
          ref=@t
          deploy=deploy-spec
          =setup
      ==
  ==
::  +published: an app this distribution publishes and boots with
::
++  published
  |=  $:  name=@t
          title=@t
          info=@t
          category=@t
          color=@t
          href=@t
          repo=@t
          ref=@t
      ==
  ^-  stock-entry
  [%github name title info category color href repo ref [%published ~] %boot]
::  +default-repos: the curated, working default apps for this distribution.
::
::    Every entry is a github repo the forge mirrors (or a %published desk
::    followed cross-ship from the distributor). The forge itself is not one:
::    it is a nexus of this shell at /apps/shell/forge. The kernel is not an
::    entry: a ship takes %grubbery from its distributor.
::
++  default-repos
  ^-  (list stock-entry)
  :~  %:  published
          'lattice'
          'Lattice'
          'Personal wiki, notes, documents, and decentralized publishing'
          'Knowledge'
          '#4c51bf'
          '/apps/lattice/rune'
          'nisfeb/lattice'
          'main'
      ==
      %:  published
          'auspex'
          'Auspex'
          'End-to-end signed email client for IMAP/SMTP and ship mail'
          'Email'
          '#6b46c1'
          '/apps/auspex'
          'nisfeb/auspex'
          'master'
      ==
      %:  published
          'calendar'
          'Calendar'
          'Events, schedules, external calendar sync, and Today card'
          'Productivity'
          '#2b6cb0'
          '/apps/calendar'
          'nisfeb/calendar'
          'main'
      ==
      %:  published
          'armillary'
          'Armillary'
          'AI inference gateway, model setup, and credit balance'
          'AI'
          '#c05621'
          '/apps/armillary'
          'nisfeb/armillary'
          'main'
      ==
      %:  published
          'orrery'
          'Orrery'
          'Daily digest across your mail, calendar, messages, and feeds'
          'Digest'
          '#2f855a'
          '/apps/orrery'
          'nisfeb/orrery'
          'main'
      ==
      :*  %github
          'gw-suite'
          'Groundwire Suite'
          'Bitcoin wallet, Nostr client, block explorer, and pastebin'
          'Bitcoin & Web'
          '#1b1f23'
          '/grubbery/desk/gw-suite'
          'gwbtc/gw-suite'
          'main'
          [%desk ~]
          %offer
      ==
  ==
::  +stock-name: an entry's desk slug
::
++  stock-name
  |=  e=stock-entry
  ^-  @t
  name.e
::  +is-installable: whether an entry produces a desk shown under Recommended
::
++  is-installable
  |=  e=stock-entry
  ^-  ?
  ?=(?(%desk %published) -.deploy.e)
::  +deploy-json: the deploy spec as the repo's config.json carries it
::
++  deploy-json
  |=  d=deploy-spec
  ^-  json
  ?-  -.d
    ?(%desk %published)
      (pairs:enjs:format ~[['kind' s+'version'] ['file' s+'code/version.json']])
    %clay
      (pairs:enjs:format ~[['kind' s+'clay'] ['desk' s+desk.d] ['dir' s+dir.d]])
  ==
::  +find-stock: the default-repos entry whose name matches, if any
::
++  find-stock
  |=  nom=@t
  ^-  (unit stock-entry)
  =/  todo=(list stock-entry)  default-repos
  |-  ^-  (unit stock-entry)
  ?~  todo  ~
  ?:  =(nom (stock-name i.todo))  `i.todo
  $(todo t.todo)
::  +stock-item-json: serialize one stock entry with its synced status
::  for GET /grubbery/tiles/desks/stock
::
++  stock-item-json
  |=  [e=stock-entry synced=?]
  ^-  json
  %-  pairs:enjs:format
  :~  ['name' s+name.e]
      ['title' s+title.e]
      ['info' s+info.e]
      ['category' s+category.e]
      ['color' s+color.e]
      ['href' s+href.e]
      ['kind' s+?:(?=(%published -.deploy.e) 'published' 'github')]
      ['repo' s+repo.e]
      ['ref' s+ref.e]
      ['synced' b+synced]
      ['setup' s+setup.e]
      ['deploy' (deploy-json deploy.e)]
  ==
::  +under-boot-entry: is this app path under the desk of a %boot stock entry?
::
++  under-boot-entry
  |=  app=@t
  ^-  ?
  %+  lien  default-repos
  |=  e=stock-entry
  ^-  ?
  ?.  =(%boot setup.e)  %.n
  =/  pre=@t
    (crip "/apps/shell/desks/{(trip (stock-name e))}.desk/desk/data/")
  =(pre (end [3 (met 3 pre)] app))
--
