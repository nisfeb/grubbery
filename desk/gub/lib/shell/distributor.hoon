::  lib/shell/distributor: resolve the ship a follower pulls %published
::  apps from.
::
::    Supports multi-tier relays (e.g. ~ricsul-bilwyt -> ~infinitum-pub ->
::    hosted fleet): the origin ship (~ricsul-bilwyt) builds from GitHub,
::    and every other ship pulls %published app desks from whatever ship it
::    tracks %grubbery from in Kiln (checking /permit/update-held.json if
::    an update window temporarily paused the Kiln sync). When neither
::    lookup names a remote ship (e.g. manual |pause %grubbery), an
::    existing remote ship source is preserved instead of being overwritten
::    back to the origin; only unconfigured or local-forge desks fall back
::    to ~ricsul-bilwyt.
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
::  +resolve-tracked: %grubbery's remote publisher ship from Kiln or
::  update-held.json, or ~ when untracked / self-installed.
::
++  resolve-tracked
  |=  [our=@p default=@p raw-sources=(unit *) held=(map @t json)]
  ^-  (unit @p)
  ?:  =(our default)  `default
  =/  kiln=(unit @p)  (source-from-kiln raw-sources)
  ?:  ?&(?=(^ kiln) !=(u.kiln our))  kiln
  =/  paused=(unit @p)  (source-from-held held)
  ?:  ?&(?=(^ paused) !=(u.paused our))  paused
  ~
::  +resolve-distributor: convenience wrapper returning +resolve-tracked
::  with fallback to default.
::
++  resolve-distributor
  |=  [our=@p default=@p raw-sources=(unit *) held=(map @t json)]
  ^-  @p
  (fall (resolve-tracked our default raw-sources held) default)
::  +is-ship-source: %.y when a desk source.json `code` string already
::  targets a remote ship (starts with '~' and parses a @p prefix before '/').
::
++  is-ship-source
  |=  code=@t
  ^-  ?
  =/  t=tape  (trip code)
  ?~  t  %.n
  ?.  =('~' i.t)  %.n
  =/  slash=(unit @ud)  (find "/" `tape`t)
  ?~  slash  %.n
  ?=(^ (slaw %p (crip (scag u.slash `tape`t))))
::  +desk-source: cross-ship code road for a %published desk on pub
::
++  desk-source
  |=  [pub=@p nom=@t]
  ^-  @t
  (crip "{<pub>}/apps/shell/desks/{(trip nom)}.desk/desk/code")
::  +pick-desk-source: choose the target `code` road for a follower desk.
::
::    - When +resolve-tracked found a remote publisher `pub`, targets `pub`.
::    - When untracked/paused (`~`), preserves an existing remote ship
::      source (e.g. a relay during manual |pause %grubbery) and only falls
::      back to `default` when the desk has no remote ship source yet.
::
++  pick-desk-source
  |=  [default=@p tracked=(unit @p) current-code=@t nom=@t]
  ^-  @t
  ?^  tracked
    (desk-source u.tracked nom)
  ?:  (is-ship-source current-code)
    current-code
  (desk-source default nom)
--
