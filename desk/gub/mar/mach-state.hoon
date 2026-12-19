::  mach-state: raw TCP client service table (/sys/mach/main.mach-state)
::
|_  st=mach-state:nexus
++  grab
  |%
  ++  noun  ,mach-state:nexus
  --
++  grow
  |%
  ++  noun  st
  ++  json
    ^-  ^json
    :-  %o
    %-  ~(gas by *(map @t ^json))
    :~  ['version' [%n '0']]
        ['next' (numb:enjs:format next.st)]
        :-  'conns'
        :-  %a
        %+  turn  ~(tap by conns.st)
        |=  [name=path r=mach-row:nexus]
        %-  pairs:enjs:format
        :~  ['name' s+(spat name)]
            ['owner' s+(spat (snoc path.owner.r name.owner.r))]
            ['key' s+(spat key.r)]
            :-  'addr'
            ?-  -.addr.r
              %if  s+(rap 3 (scot %if p.addr.r) ':' (scot %ud q.addr.r) ~)
              %is  s+(rap 3 '[' (scot %is p.addr.r) ']:' (scot %ud q.addr.r) ~)
            ==
        ==
    ==
  ++  mime
    ^-  ^mime
    =/  txt=@t  (en:json:html json)
    [/application/json (as-octs:mimes:html txt)]
  --
--
