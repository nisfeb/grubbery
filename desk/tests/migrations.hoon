/+  *test, nexus, migrations, tarball
::  +sweep-hist rebuilds a history whose tree is damaged instead of
::  crashing: a %7 ship's root fold history held a node with an atom
::  tail, and every load from %7 failed in +tap on it.
::
=>
|%
++  hon  hon-12:migrations
+$  hist  hist-12:migrations
++  entry
  |=  n=@ud
  ^-  [cass:clay entry-12:migrations]
  [[n (add ~2026.1.1 (mul n ~s1))] [[%firm [~ `@uvI`n]] ~]]
++  five  (gas:hon *hist (turn (gulf 1 5) entry))
++  tomb
  |=  n=@ud
  ^-  [cass:clay entry-12:migrations]
  [[n (add ~2026.1.1 (mul n ~s1))] [[%tomb ~] ~]]
::  a %7 hot file: every write but the last tombed
++  hot
  |=  n=@ud
  ^-  hist
  (gas:hon *hist (snoc (turn (gulf 1 (dec n)) tomb) (entry n)))
::  the same tree with the root's left child cut down to [n 0], a node
::  whose tail is an atom
++  damaged
  ^-  hist
  =/  raw=*  five
  ?>  ?=([* [* * *] *] raw)
  =/  bad=*  [-.raw [[-.+<.raw 0] +>.raw]]
  !<(hist [-:!>(*hist) bad])
--
|%
++  test-tap-crashes-on-the-damaged-tree
  (expect-fail |.((tap:hon damaged)))
::
++  test-sweep-hist-keeps-a-healthy-history
  %+  expect-eq
    !>((tap:hon five))
  !>((tap:hon (sweep-hist:migrations / five)))
::
++  test-sweep-hist-rebuilds-a-damaged-history
  =/  out=hist  (sweep-hist:migrations / damaged)
  =/  keys=(list @ud)  (turn (tap:hon out) |=([k=cass:clay *] ud.k))
  ;:  weld
    ::  the result walks
    (expect-eq !>(%.y) !>(?=(^ keys)))
    ::  the top version survives, and nothing is invented
    (expect-eq !>(5) !>((rear keys)))
    (expect-eq !>(%.y) !>((levy keys |=(k=@ud &((gte k 1) (lte k 5))))))
    ::  only what hung below the damaged node is lost
    (expect-eq !>(%.y) !>((gth (lent keys) 1)))
  ==
::
++  test-sweep-hist-drops-tombs-keeps-top
  =/  h=hist  (gas:hon *hist ~[(entry 1) (tomb 2) (entry 3) (tomb 4)])
  %+  expect-eq
    !>(`(list @ud)`~[1 3 4])
  !>((turn (tap:hon (sweep-hist:migrations / h)) |=([k=cass:clay *] ud.k)))
::
++  test-sweep-hist-a-hot-history
  ::  200.000 writes, all but the last tombed: one entry survives
  =/  out=hist  (sweep-hist:migrations /sys/behn (hot 200.000))
  %+  expect-eq
    !>(`(list @ud)`~[200.000])
  !>((turn (tap:hon out) |=([k=cass:clay *] ud.k)))
::  +rekey: a ship that crossed %16 -> %17 with its old keys. Two
::  versions of /sub/x differ only in the compile key %17 dropped, so
::  they become one leaf, and so do the two trees that held them. The
::  root was written after %17: its own key is right, and it names
::  children by keys that are not. The oracle is +put-ject, the arm that
::  writes the silo of a ship that was never at %16.
::
++  rekeyed
  =/  hoon=blot:tarball  [/ %txt]
  =/  si  si:nexus
  =/  nob  |=(n=* `@uvI`(sham n))
  =/  l16
    |=  ckey=@uv
    ^-  ject-16:migrations
    [%leaf (nob 'old') [hoon ckey /] %.y ~]
  =/  t16
    |=  kid=@uvI
    ^-  ject-16:migrations
    [%tree ~ %.y ~ (malt ~[[%x kid]]) ~]
  =/  [a1=@uvI a2=@uvI]  [(nob (l16 0v1)) (nob (l16 0v2))]
  =/  [t1=@uvI t2=@uvI]  [(nob (t16 a1)) (nob (t16 a2))]
  =/  ola=ject:nexus  [%leaf (nob 'old') hoon %.y ~]
  =/  nyu=ject:nexus  [%leaf (nob 'new') hoon %.y ~]
  =/  sub=ject:nexus  [%tree ~ %.y ~ (malt ~[[%x (nob ola)]]) ~]
  =/  top
    |=  kid=@uvI
    ^-  ject:nexus
    [%tree ~ %.y ~ (malt ~[[%y (nob nyu)]]) (malt ~[[%sub kid ~]])]
  =/  old=state-16:migrations  *state-16:migrations
  =.  silo.old
    :-  (malt ~[[(nob 'old') 2 'old'] [(nob 'new') 1 'new']])
    %-  malt
    ^-  (list [@uvI @ud ject-16:migrations])
    ~[[a1 3 (l16 0v1)] [a2 3 (l16 0v2)] [t1 1 (t16 a1)] [t2 2 (t16 a2)]]
  =/  mid=silo:nexus  silo:(state-16-to-17:migrations old)
  =.  jects.mid
    %-  ~(gas by jects.mid)
    ~[[(nob nyu) 2 nyu] [(nob (top t2)) 2 (top t2)]]
  ::  what holds names, given the leaf's two, the subtree's two, the root
  =/  held
    |=  [a=@uvI b=@uvI c=@uvI d=@uvI r=@uvI]
    ^-  [born:nexus pool:nexus (qeu take:nexus)]
    =/  his
      |=  js=(list @uvI)
      =|  [n=@ud h=hist:hist:nexus]
      |-  ^+  h
      ?~  js  h
      %=  $
        js  t.js
        n   +(n)
        h   (put-pace:hist:nexus h [+(n) (add ~2026.1.1 n)] [%firm i.js])
      ==
    =/  bon=born:nexus
      %-  ~(gas of *born:nexus)
      :~  [/ (his ~[r]) (malt ~[[%y (his ~[(nob nyu)])]])]
          [/sub (his ~[c d]) (malt ~[[%x (his ~[a b])]])]
      ==
    =/  peep=take:fiber:nexus  [~ ~ %peep /p %& ~[[[1 ~2026.1.1] a]]]
    =/  news=take:fiber:nexus
      [~ ~ %news /n *wave:nexus ~ %file [2 ~2026.1.1] b ~ /sub]
    =/  peek=take:fiber:nexus
      [~ ~ %peek /q %ball *wave:nexus r %.y /]
    =/  pol=pool:nexus
      %+  ~(put of *pool:nexus)  /sub
      :-  ~
      %-  malt
      ^-  (list [@ta proc:fiber:nexus])
      :~  :-  %x
          :+  |+~
            (~(gas to *(qeu take:fiber:nexus)) ~[peep])
          (~(gas to *(qeu take:fiber:nexus)) ~[news])
      ==
    [bon pol (~(gas to *(qeu take:nexus)) ~[[[/sub %x] peek]])]
  ::  the same ship, had it never been at %16
  =/  exp=silo:nexus
    [(malt ~[[(nob 'old') 0 'old'] [(nob 'new') 0 'new']]) ~]
  =.  exp  +:(~(put-ject si exp) ola)
  =.  exp  +:(~(put-ject si exp) ola)
  =.  exp  +:(~(put-ject si exp) sub)
  =.  exp  +:(~(put-ject si exp) sub)
  =.  exp  +:(~(put-ject si exp) nyu)
  =.  exp  +:(~(put-ject si exp) (top (nob sub)))
  =.  exp  (~(bump-ject-ref si exp) (nob (top (nob sub))))
  =.  exp  (~(bump-ject-ref si exp) (nob ola))
  =.  exp  (~(bump-ject-ref si exp) (nob ola))
  =/  was  (held a1 a2 t1 t2 (nob (top t2)))
  =/  wil
    (held (nob ola) (nob ola) (nob sub) (nob sub) (nob (top (nob sub))))
  :+  mid
    (rekey:migrations -.was mid +<.was +>.was)
  [-.wil exp +<.wil +>.wil]
::
++  test-rekey-matches-a-ship-that-never-migrated
  =/  [mid=silo:nexus got=[b=born:nexus s=silo:nexus p=pool:nexus o=(qeu take:nexus)] exp=[b=born:nexus s=silo:nexus p=pool:nexus o=(qeu take:nexus)]]
    rekeyed
  ;:  weld
    (expect-eq !>(%.y) !>((stale-jects:migrations mid)))
    (expect-eq !>(%.n) !>((stale-jects:migrations s.got)))
    (expect-eq !>(jects.s.exp) !>(jects.s.got))
    (expect-eq !>(nouns.s.exp) !>(nouns.s.got))
    (expect-eq !>(b.exp) !>(b.got))
    (expect-eq !>(`*`p.exp) !>(`*`p.got))
    (expect-eq !>(`*`o.exp) !>(`*`o.got))
    ::  a second pass finds nothing to do
    (expect-eq !>(`*`got) !>(`*`(rekey:migrations got)))
  ==
::  a silo an old bug left short of refs, or of a child, still loads
::
++  test-rekey-survives-bad-books
  =/  gone=@uvI  `@uvI`1
  =/  tee=ject:nexus  [%tree ~ %.n ~ (malt ~[[%x gone]]) ~]
  =/  bad=silo:nexus
    [~ (malt ~[[`@uvI`2 0 tee] [`@uvI`3 0 tee]])]
  =/  out  (rekey-silo:migrations bad)
  %+  expect-eq
    !>(`(map jobe:nexus [refs=@ud =ject:nexus])`(malt ~[[`@uvI`(sham tee) 0 tee]]))
  !>(jects.+.out)
--
