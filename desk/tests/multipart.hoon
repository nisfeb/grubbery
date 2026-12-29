::  tests/lib/multipart: multipart/form-data request decoding
::
/+  *test, multipart
|%
++  crlf  '\0d\0a'
++  ct    'multipart/form-data; boundary='
++  mk-req
  |=  [del=@t body=@t]
  ^-  [header-list:http (unit octs)]
  :-  ~[['content-type' (cat 3 ct del)]]
  `[(met 3 body) body]
::
++  dc
  |=  [del=@t body=@t]
  =/  r  (mk-req del body)
  (de-request:multipart -.r +.r)
::
++  one-part
  %+  rap  3
  :~  '--XB'  crlf
      'Content-Disposition: form-data; name="a"'  crlf  crlf
      'hello'  crlf  '--XB--'  crlf
  ==
::
++  test-simple-field
  =/  r  (dc 'XB' one-part)
  ?>  ?=(^ r)
  ?>  ?=([[@ *] ~] u.r)
  ;:  weld
    (expect-eq !>('a') !>(-.i.u.r))
    (expect-eq !>(5) !>(p.body.+.i.u.r))
    (expect-eq !>('hello') !>(q.body.+.i.u.r))
    (expect-eq !>(~) !>(file.+.i.u.r))
    (expect-eq !>(~) !>(type.+.i.u.r))
    (expect-eq !>(~) !>(code.+.i.u.r))
  ==
::
++  test-no-body
  %+  expect-eq  !>(~)
  !>((de-request:multipart ~[['content-type' (cat 3 ct 'XB')]] ~))
::
++  test-no-content-type-header
  %+  expect-eq  !>(~)
  !>((de-request:multipart ~ `[5 'hello']))
::
++  test-wrong-content-type
  =/  r  (mk-req 'XB' one-part)
  %+  expect-eq  !>(~)
  !>((de-request:multipart ~[['content-type' 'application/json']] +.r))
::
++  test-wrong-prefix-same-length
  ::  prefix must match exactly: 30 chars checked
  =/  r  (mk-req 'XB' one-part)
  %+  expect-eq  !>(~)
  !>((de-request:multipart ~[['content-type' 'multipart/form-data; boundarz=XB']] +.r))
::
++  test-boundary-not-in-body
  %+  expect-eq  !>(~)
  !>((dc 'ZZ' one-part))
::
++  test-file-type-and-encoding
  =/  body
    %+  rap  3
    :~  '--XB'  crlf
        'Content-Disposition: form-data; name="up"; filename="a.png"'  crlf
        'Content-Type: image/png'  crlf
        'Content-Transfer-Encoding: binary'  crlf  crlf
        'DATA'  crlf  '--XB--'
    ==
  =/  r  (dc 'XB' body)
  ?>  ?=(^ r)
  ?>  ?=([[@ *] ~] u.r)
  =/  p  +.i.u.r
  ;:  weld
    (expect-eq !>('up') !>(-.i.u.r))
    (expect-eq !>(`'a.png') !>(file.p))
    (expect-eq !>(`(unit mite)`(some `mite`/image/png)) !>(type.p))
    (expect-eq !>(`'binary') !>(code.p))
    (expect-eq !>('DATA') !>(q.body.p))
  ==
::
++  test-content-type-charset-dropped
  =/  body
    %+  rap  3
    :~  '--XB'  crlf
        'Content-Disposition: form-data; name="t"'  crlf
        'Content-Type: text/plain; charset=utf-8'  crlf  crlf
        'x'  crlf  '--XB--'
    ==
  =/  r  (dc 'XB' body)
  ?>  ?=(^ r)
  ?>  ?=([[@ *] ~] u.r)
  (expect-eq !>(`(unit mite)`(some `mite`/text/plain)) !>(type.+.i.u.r))
::
++  test-unrelated-header-sets-no-type
  ::  a header line that is not Content-Type must not become the type,
  ::  even when its tail parses as a mime segment
  =/  body
    %+  rap  3
    :~  '--XB'  crlf
        'Content-Disposition: form-data; name="t"'  crlf
        'Xtra-Header-Abcdef'  crlf  crlf
        'x'  crlf  '--XB--'
    ==
  =/  r  (dc 'XB' body)
  ?>  ?=(^ r)
  ?>  ?=([[@ *] ~] u.r)
  ;:  weld
    (expect-eq !>(*(unit mite)) !>(type.+.i.u.r))
    (expect-eq !>(*(unit @t)) !>(code.+.i.u.r))
  ==
::
++  test-first-content-type-wins
  =/  body
    %+  rap  3
    :~  '--XB'  crlf
        'Content-Disposition: form-data; name="t"'  crlf
        'Content-Type: text/a'  crlf
        'Content-Type: text/b'  crlf
        'Content-Transfer-Encoding: x1'  crlf
        'Content-Transfer-Encoding: x2'  crlf  crlf
        'x'  crlf  '--XB--'
    ==
  =/  r  (dc 'XB' body)
  ?>  ?=(^ r)
  ?>  ?=([[@ *] ~] u.r)
  ;:  weld
    (expect-eq !>(`(unit mite)`(some `mite`/text/a)) !>(type.+.i.u.r))
    (expect-eq !>(`'x1') !>(code.+.i.u.r))
  ==
::
++  test-multiple-parts-in-order
  =/  body
    %+  rap  3
    :~  '--XB'  crlf
        'Content-Disposition: form-data; name="a"'  crlf  crlf
        'one'  crlf
        '--XB'  crlf
        'Content-Disposition: form-data; name="b"'  crlf  crlf
        'two'  crlf
        '--XB'  crlf
        'Content-Disposition: form-data; name="c"'  crlf  crlf
        'three'  crlf  '--XB--'  crlf
    ==
  =/  r  (dc 'XB' body)
  ?>  ?=(^ r)
  ;:  weld
    (expect-eq !>(~['a' 'b' 'c']) !>((turn u.r |=([n=@t *] n))))
    (expect-eq !>(~['one' 'two' 'three']) !>((turn u.r |=([@ p=part:multipart] q.body.p))))
  ==
::
++  test-trailing-zero-bytes-preserved
  ::  body ends in zero bytes: length must survive
  =/  pre  '--XB\0d\0aContent-Disposition: form-data; name="z"\0d\0a\0d\0a'
  =/  post  '\0d\0a--XB--'
  =/  bin=@
    %+  can  3
    :~  [(met 3 pre) pre]
        [1 'A']
        [3 0]
        [(met 3 post) post]
    ==
  =/  r  (de-request:multipart ~[['content-type' (cat 3 ct 'XB')]] `[(add 4 (add (met 3 pre) (met 3 post))) bin])
  ?>  ?=(^ r)
  ?>  ?=([[@ *] ~] u.r)
  ;:  weld
    (expect-eq !>(4) !>(p.body.+.i.u.r))
    (expect-eq !>('A') !>(q.body.+.i.u.r))
  ==
::
++  test-empty-body
  =/  body
    %+  rap  3
    :~  '--XB'  crlf
        'Content-Disposition: form-data; name="e"'  crlf  crlf
        crlf  '--XB--'
    ==
  =/  r  (dc 'XB' body)
  ?>  ?=(^ r)
  ?>  ?=([[@ *] ~] u.r)
  (expect-eq !>(0) !>(p.body.+.i.u.r))
::
++  test-body-containing-boundary-prefix
  ::  a bare "--XB" inside content (no preceding CRLF) is not a boundary
  =/  body
    %+  rap  3
    :~  '--XB'  crlf
        'Content-Disposition: form-data; name="a"'  crlf  crlf
        'x--XBy'  crlf  '--XB--'
    ==
  =/  r  (dc 'XB' body)
  ?>  ?=(^ r)
  ?>  ?=([[@ *] ~] u.r)
  (expect-eq !>('x--XBy') !>(q.body.+.i.u.r))
::
++  test-preamble-skipped
  =/  r  (dc 'XB' (cat 3 'junk preamble' (cat 3 crlf one-part)))
  ?>  ?=(^ r)
  (expect-eq !>(1) !>((lent u.r)))
::
++  test-part-without-name-skipped
  =/  body
    %+  rap  3
    :~  '--XB'  crlf
        'Content-Disposition: form-data'  crlf  crlf
        'x'  crlf
        '--XB'  crlf
        'Content-Disposition: form-data; name="k"'  crlf  crlf
        'y'  crlf  '--XB--'
    ==
  =/  r  (dc 'XB' body)
  ?>  ?=(^ r)
  (expect-eq !>(~['k']) !>((turn u.r |=([n=@t *] n))))
::
++  test-unterminated-name-quote-skipped
  =/  body
    %+  rap  3
    :~  '--XB'  crlf
        'Content-Disposition: form-data; name="oops'  crlf  crlf
        'x'  crlf  '--XB--'
    ==
  =/  r  (dc 'XB' body)
  (expect-eq !>(`~) !>(r))
::
++  test-unterminated-filename-quote-no-file
  =/  body
    %+  rap  3
    :~  '--XB'  crlf
        'Content-Disposition: form-data; name="n"; filename="oops'  crlf  crlf
        'x'  crlf  '--XB--'
    ==
  =/  r  (dc 'XB' body)
  ?>  ?=(^ r)
  ?>  ?=([[@ *] ~] u.r)
  ;:  weld
    (expect-eq !>('n') !>(-.i.u.r))
    (expect-eq !>(~) !>(file.+.i.u.r))
  ==
::
++  test-header-without-separator-stops
  ::  no blank line between headers and body: nothing parsed
  =/  body
    %+  rap  3
    :~  '--XB'  crlf
        'Content-Disposition: form-data; name="a"'  crlf
        '--XB--'
    ==
  (expect-eq !>(`~) !>((dc 'XB' body)))
::
++  test-no-closing-boundary
  =/  body
    %+  rap  3
    :~  '--XB'  crlf
        'Content-Disposition: form-data; name="a"'  crlf  crlf
        'hello'
    ==
  (expect-eq !>(`~) !>((dc 'XB' body)))
::
++  test-boundary-only
  (expect-eq !>(`~) !>((dc 'XB' '--XB')))
::
++  test-find-in
  ;:  weld
    (expect-eq !>(`2) !>((find-in:multipart 'cd' 2 'abcdef' 6 0)))
    (expect-eq !>(`4) !>((find-in:multipart 'ef' 2 'abcdef' 6 3)))
    (expect-eq !>(`0) !>((find-in:multipart 'ab' 2 'abcdef' 6 0)))
    (expect-eq !>(~) !>((find-in:multipart 'ab' 2 'abcdef' 6 1)))
    (expect-eq !>(~) !>((find-in:multipart 'xy' 2 'abcdef' 6 0)))
    ::  match ending exactly at hay-len is found; one past is not
    (expect-eq !>(`4) !>((find-in:multipart 'ef' 2 'abcdef' 6 0)))
    (expect-eq !>(~) !>((find-in:multipart 'ef' 2 'abcdef' 5 0)))
    ::  first byte matches but rest differs
    (expect-eq !>(`1) !>((find-in:multipart 'ab' 2 'aabab' 5 0)))
  ==
::
++  test-split-crlf
  ;:  weld
    (expect-eq !>(~["ab" "cd"]) !>((split-crlf:multipart (trip 'ab\0d\0acd'))))
    (expect-eq !>(~["ab"]) !>((split-crlf:multipart (trip 'ab'))))
    (expect-eq !>(*wall) !>((split-crlf:multipart ~)))
    ::  lone CR or LF is not a separator
    (expect-eq !>(~[(trip 'a\0db')]) !>((split-crlf:multipart (trip 'a\0db'))))
    (expect-eq !>(~[(trip 'a\0ab')]) !>((split-crlf:multipart (trip 'a\0ab'))))
    ::  trailing CRLF: no empty last line
    (expect-eq !>(~["ab"]) !>((split-crlf:multipart (trip 'ab\0d\0a'))))
  ==
--
