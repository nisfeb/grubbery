::  lib/shell/distributor: resolve the ship a follower pulls %published
::  apps from.
::
::    Supports multi-tier relays (e.g. ~ricsul-bilwyt -> ~infinitum-pub ->
::    hosted fleet): the origin ship (~ricsul-bilwyt) builds from GitHub,
::    and every other ship pulls %published app desks from whatever ship it
::    tracks %grubbery from in Kiln (checking /permit/update-held.json if
::    an update window temporarily paused the Kiln sync, and falling back
::    to ~ricsul-bilwyt for local/untracked installs).
::
|%
::  +source-from-kiln: extract %grubbery's active publisher ship from
::  /gx/hood/kiln/sources/noun, or ~ on parse failure / missing entry
::
++  source-from-kiln
  |=  raw-sources=(unit *)
  ^-  (unit @p)
  ?~  raw-sources  ~
  =/  got=(each (map desk [her=ship rem=desk]) tang)
    (mule |.(;;((map desk [her=ship rem=desk]) u.raw-sources)))
  ?:  ?=(%| -.got)  ~
  =/  grub=(unit [her=ship rem=desk])  (~(get by p.got) %grubbery)
  ?~  grub  ~
  `her.u.grub
::  +source-from-held: extract %grubbery's recorded publisher ship from
::  /permit/update-held.json when an update window paused its Kiln sync
::
++  source-from-held
  |=  held=(map @t json)
  ^-  (unit @p)
  =/  entry=(unit json)  (~(get by held) 'grubbery')
  ?.  ?=([~ %o *] entry)  ~
  =/  ship-val=(unit json)  (~(get by p.u.entry) 'ship')
  ?.  ?=([~ %s *] ship-val)  ~
  (slaw %p p.u.ship-val)
::  +resolve-distributor: determine which ship to pull %published desks
::  from.
::
::    - On the origin ship (our == default), always returns default so the
::      origin keeps building from its GitHub forge.
::    - On any other ship, prefers %grubbery's active Kiln source ship (if
::      != our), then /permit/update-held.json (if != our), then default.
::
++  resolve-distributor
  |=  [our=@p default=@p raw-sources=(unit *) held=(map @t json)]
  ^-  @p
  ?:  =(our default)  default
  =/  kiln=(unit @p)  (source-from-kiln raw-sources)
  ?:  ?&(?=(^ kiln) !=(u.kiln our))  u.kiln
  =/  paused=(unit @p)  (source-from-held held)
  ?:  ?&(?=(^ paused) !=(u.paused our))  u.paused
  default
::  +desk-source: cross-ship code road for a %published desk on pub
::
++  desk-source
  |=  [pub=@p nom=@t]
  ^-  @t
  (crip "{<pub>}/apps/shell/desks/{(trip nom)}.desk/desk/code")
--
