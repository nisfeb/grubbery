::  tests/shell-contacts-import: validation, normalization, duplicate
::  matching, merge/skip/overwrite planning, and book ID safety.
::
/<  test  /lib/test.hoon
/<  cimp  /lib/shell/contacts-import.hoon
%-  run-tests:test
!>
|%
++  jobj
  |=  l=(list [@t json])
  ^-  json
  [%o (~(gas by *(map @t json)) l)]
::  +test-parse-mode: accepts valid duplicate strategies and rejects junk
::
++  test-parse-mode
  |.  ^-  tang
  ;:  weld
    (expect-eq:test !>(`(unit dup-mode:cimp)`[~ %skip]) !>((parse-mode:cimp '')))
    (expect-eq:test !>(`(unit dup-mode:cimp)`[~ %skip]) !>((parse-mode:cimp '  SKIP ')))
    (expect-eq:test !>(`(unit dup-mode:cimp)`[~ %merge]) !>((parse-mode:cimp 'merge')))
    (expect-eq:test !>(`(unit dup-mode:cimp)`[~ %overwrite]) !>((parse-mode:cimp 'Overwrite')))
    (expect-eq:test !>(`(unit dup-mode:cimp)`~) !>((parse-mode:cimp 'replace-all')))
  ==
::  +test-book-id-and-slugify: enforces Clay-safe lowercase @ta slugs
::
++  test-book-id-and-slugify
  |.  ^-  tang
  =/  used=(set @ta)  (sy ~[%alice-smith %alice-smith-2])
  =/  f1=(map @t json)  (~(gas by *(map @t json)) ~[['nickname' s+'Alice Smith']])
  =/  f2=(map @t json)  (~(gas by *(map @t json)) ~[['email' s+'bob.jones@example.com']])
  ;:  weld
    (expect-eq:test !>(%.y) !>((valid-book-id:cimp 'alice-smith-2')))
    (expect-eq:test !>(%.n) !>((valid-book-id:cimp '')))
    (expect-eq:test !>(%.n) !>((valid-book-id:cimp 'Alice')))
    (expect-eq:test !>(%.n) !>((valid-book-id:cimp '../overlays/zod')))
    (expect-eq:test !>(%.n) !>((valid-book-id:cimp '-leading')))
    (expect-eq:test !>(%.n) !>((valid-book-id:cimp 'trailing-')))
    (expect-eq:test !>(%.n) !>((valid-book-id:cimp 'has space')))
    (expect-eq:test !>(%alice-smith) !>((slugify:cimp '  Alice, Smith! ')))
    (expect-eq:test !>(%contact) !>((slugify:cimp '!!!')))
    (expect-eq:test !>(%alice-smith-3) !>((next-book-id:cimp f1 ~ used)))
    (expect-eq:test !>(%bob-jones) !>((next-book-id:cimp f2 ~ used)))
  ==
::  +test-sanitize-contact: normalizes fields, promotes name, blocks junk
::
++  test-sanitize-contact
  |.  ^-  tang
  =/  ship-raw=json
    %-  jobj
    :~  ['ship' s+'  SAMPEL-PALNET ']
        ['name' s+'  Sampel  ']
        ['labels' s+'Friends, work, friends, ']
        ['__proto__' s+'bad']
        ['empty' s+'   ']
    ==
  =/  ship-clean=(unit clean-contact:cimp)  (sanitize-contact:cimp ship-raw)
  =/  bad-ship=(unit clean-contact:cimp)
    (sanitize-contact:cimp (jobj ~[['ship' s+'~not-a-real-ship'] ['nickname' s+'Oops']]))
  =/  empty-book=(unit clean-contact:cimp)
    (sanitize-contact:cimp (jobj ~[['notes' s+'no identity']]))
  =/  valid-book=(unit clean-contact:cimp)
    (sanitize-contact:cimp (jobj ~[['email' s+'  Alice@Example.com '] ['labels' a+~[s+'VIP' s+'vip']]]))
  ;:  weld
    (expect:test !>(?=(^ ship-clean)))
    (expect-eq:test !>(`(unit @p)`[~ ~sampel-palnet]) !>(?~(ship-clean ~ ship.u.ship-clean)))
    (expect-eq:test !>('Sampel') !>(?~(ship-clean '' (map-gs:cimp fields.u.ship-clean 'nickname'))))
    (expect-eq:test !>(`json`~) !>(?~(ship-clean ~ (fall (~(get by fields.u.ship-clean) '__proto__') ~))))
    (expect-eq:test !>(`json`~) !>(?~(ship-clean ~ (fall (~(get by fields.u.ship-clean) 'name') ~))))
    (expect-eq:test !>(`json`a+~[s+'Friends' s+'work']) !>(?~(ship-clean ~ (fall (~(get by fields.u.ship-clean) 'labels') ~))))
    (expect-eq:test !>('import') !>(?~(ship-clean '' (map-gs:cimp fields.u.ship-clean 'source'))))
    ::  invalid ship string is rejected rather than silently stored in book
    (expect-eq:test !>(`(unit clean-contact:cimp)`~) !>(bad-ship))
    ::  non-ship contact without nickname/email/phone is rejected
    (expect-eq:test !>(`(unit clean-contact:cimp)`~) !>(empty-book))
    ::  valid non-ship contact with email passes
    (expect:test !>(?=(^ valid-book)))
    (expect-eq:test !>('Alice@Example.com') !>(?~(valid-book '' (map-gs:cimp fields.u.valid-book 'email'))))
  ==
::  +test-merge-fields: fills missing values and unions labels without clobbering
::
++  test-merge-fields
  |.  ^-  tang
  =/  old=(map @t json)
    %-  ~(gas by *(map @t json))
    :~  ['nickname' s+'Bob']
        ['source' s+'ames']
        ['labels' a+~[s+'Urbit']]
    ==
  =/  inc=(map @t json)
    %-  ~(gas by *(map @t json))
    :~  ['nickname' s+'Robert']
        ['email' s+'bob@example.com']
        ['source' s+'import']
        ['labels' a+~[s+'urbit' s+'Work']]
    ==
  =/  [m1=(map @t json) c1=?]  (merge-fields:cimp old inc)
  =/  [m2=(map @t json) c2=?]  (merge-fields:cimp m1 inc)
  ;:  weld
    (expect-eq:test !>(%.y) !>(c1))
    ::  existing nickname and source are preserved
    (expect-eq:test !>('Bob') !>((map-gs:cimp m1 'nickname')))
    (expect-eq:test !>('ames') !>((map-gs:cimp m1 'source')))
    ::  missing email is filled in
    (expect-eq:test !>('bob@example.com') !>((map-gs:cimp m1 'email')))
    ::  labels are unioned case-insensitively
    (expect-eq:test !>(`json`a+~[s+'Urbit' s+'Work']) !>((fall (~(get by m1) 'labels') ~)))
    ::  re-merging identical incoming data is a no-op
    (expect-eq:test !>(%.n) !>(c2))
  ==
::  +test-plan-import-ships: skip, merge, overwrite, self-skip, within-batch dedup
::
++  test-plan-import-ships
  |.  ^-  tang
  =/  cur-ov=(map @p (map @t json))
    %-  ~(gas by *(map @p (map @t json)))
    :~  :-  ~zod
        (~(gas by *(map @t json)) ~[['nickname' s+'Old Zod'] ['source' s+'ames']])
    ==
  =/  batch=(list json)
    :~  (jobj ~[['ship' s+'~zod'] ['nickname' s+'New Zod'] ['email' s+'zod@urbit.org'] ['labels' a+~[s+'Core']]])
        (jobj ~[['ship' s+'~bus'] ['nickname' s+'Bus One']])
        (jobj ~[['ship' s+'~bus'] ['phone' s+'+1 555-010-2020']])
        (jobj ~[['ship' s+'~mun'] ['nickname' s+'Myself']])
        (jobj ~[['ship' s+'~bad-ship-name'] ['nickname' s+'Broken']])
    ==
  =/  p-skip=import-plan:cimp   (plan-import:cimp ~mun %skip cur-ov ~ batch)
  =/  p-merge=import-plan:cimp  (plan-import:cimp ~mun %merge cur-ov ~ batch)
  =/  p-over=import-plan:cimp   (plan-import:cimp ~mun %overwrite cur-ov ~ batch)
  =/  ov-merge=(map @p json)  (~(gas by *(map @p json)) overlays.p-merge)
  =/  ov-over=(map @p json)   (~(gas by *(map @p json)) overlays.p-over)
  ;:  weld
    ::  skip mode: ~bus created (1), ~zod + dup ~bus + self ~mun skipped (3), bad ship invalid (1)
    (expect-eq:test !>(`@ud`1) !>(created.p-skip))
    (expect-eq:test !>(`@ud`0) !>(updated.p-skip))
    (expect-eq:test !>(`@ud`3) !>(skipped.p-skip))
    (expect-eq:test !>(`@ud`1) !>(invalid.p-skip))
    (expect-eq:test !>(`@ud`5) !>(total.p-skip))
    (expect-eq:test !>(`@ud`1) !>((lent overlays.p-skip)))
    ::  merge mode: ~bus created (1), ~zod updated + dup ~bus updated (2), self ~mun skipped (1), bad invalid (1)
    (expect-eq:test !>(`@ud`1) !>(created.p-merge))
    (expect-eq:test !>(`@ud`2) !>(updated.p-merge))
    (expect-eq:test !>(`@ud`1) !>(skipped.p-merge))
    (expect-eq:test !>(`@ud`1) !>(invalid.p-merge))
    (expect-eq:test !>(`@ud`2) !>((lent overlays.p-merge)))
    ::  merged ~zod kept Old Zod and gained email
    (expect-eq:test !>('Old Zod') !>((map-gs:cimp (json-map:cimp (~(got by ov-merge) ~zod)) 'nickname')))
    (expect-eq:test !>('zod@urbit.org') !>((map-gs:cimp (json-map:cimp (~(got by ov-merge) ~zod)) 'email')))
    ::  merged ~bus combined both rows from the same batch into one write
    (expect-eq:test !>('Bus One') !>((map-gs:cimp (json-map:cimp (~(got by ov-merge) ~bus)) 'nickname')))
    (expect-eq:test !>('+1 555-010-2020') !>((map-gs:cimp (json-map:cimp (~(got by ov-merge) ~bus)) 'phone')))
    ::  overwrite mode: ~zod replaced with New Zod
    (expect-eq:test !>(`@ud`1) !>(created.p-over))
    (expect-eq:test !>(`@ud`2) !>(updated.p-over))
    (expect-eq:test !>('New Zod') !>((map-gs:cimp (json-map:cimp (~(got by ov-over) ~zod)) 'nickname')))
  ==
::  +test-plan-import-book: email, phone, and non-conflicting nickname dedup
::
++  test-plan-import-book
  |.  ^-  tang
  =/  cur-bk=(map @ta (map @t json))
    %-  ~(gas by *(map @ta (map @t json)))
    :~  :-  %alice-smith
        (~(gas by *(map @t json)) ~[['nickname' s+'Alice Smith'] ['email' s+'alice@example.com']])
        :-  %bob-jones
        (~(gas by *(map @t json)) ~[['nickname' s+'Bob Jones'] ['phone' s+'(555) 123-4567']])
    ==
  =/  batch=(list json)
    :~  ::  matches Alice by email (case-insensitive) and adds phone
        (jobj ~[['nickname' s+'Alice S.'] ['email' s+'ALICE@example.com'] ['phone' s+'+1 555-999-0000']])
        ::  different email with same name "Alice Smith" -> distinct contact, gets alice-smith-2
        (jobj ~[['nickname' s+'Alice Smith'] ['email' s+'alice@other.org']])
        ::  matches Bob by normalized phone digits and adds email
        (jobj ~[['nickname' s+'Bobby'] ['phone' s+'555.123.4567'] ['email' s+'bob@example.com']])
        ::  new contact Carol, followed by duplicate Carol with no conflicting email
        (jobj ~[['nickname' s+'Carol Danvers']])
        (jobj ~[['nickname' s+'  carol   danvers '] ['email' s+'carol@example.com']])
    ==
  =/  p-merge=import-plan:cimp  (plan-import:cimp ~mun %merge ~ cur-bk batch)
  =/  bk-map=(map @ta json)  (~(gas by *(map @ta json)) book.p-merge)
  ;:  weld
    ::  alice@other.org created + carol created = 2 created; alice + bob + carol-2 = 3 updated
    (expect-eq:test !>(`@ud`2) !>(created.p-merge))
    (expect-eq:test !>(`@ud`3) !>(updated.p-merge))
    (expect-eq:test !>(`@ud`0) !>(skipped.p-merge))
    (expect-eq:test !>(`@ud`0) !>(invalid.p-merge))
    ::  Alice Smith kept existing nickname and gained phone
    (expect-eq:test !>('Alice Smith') !>((map-gs:cimp (json-map:cimp (~(got by bk-map) %alice-smith)) 'nickname')))
    (expect-eq:test !>('+1 555-999-0000') !>((map-gs:cimp (json-map:cimp (~(got by bk-map) %alice-smith)) 'phone')))
    ::  Second Alice with different email was NOT merged into alice-smith
    (expect:test !>((~(has by bk-map) %alice-smith-2)))
    (expect-eq:test !>('alice@other.org') !>((map-gs:cimp (json-map:cimp (~(got by bk-map) %alice-smith-2)) 'email')))
    ::  Bob matched by phone digits and gained email
    (expect-eq:test !>('bob@example.com') !>((map-gs:cimp (json-map:cimp (~(got by bk-map) %bob-jones)) 'email')))
    ::  Carol matched within-batch by normalized name and gained email
    (expect-eq:test !>('carol@example.com') !>((map-gs:cimp (json-map:cimp (~(got by bk-map) %carol-danvers)) 'email')))
  ==
::  +test-parse-import-request: validates payload structure and summary encoding
::
++  test-parse-import-request
  |.  ^-  tang
  =/  ok-req=(each [mode=dup-mode:cimp contacts=(list json)] @t)
    (parse-import-request:cimp (jobj ~[['mode' s+'merge'] ['contacts' a+~[(jobj ~[['email' s+'a@b.co']])]]]))
  =/  bad-mode=(each [mode=dup-mode:cimp contacts=(list json)] @t)
    (parse-import-request:cimp (jobj ~[['mode' s+'nope'] ['contacts' a+~]]))
  =/  no-arr=(each [mode=dup-mode:cimp contacts=(list json)] @t)
    (parse-import-request:cimp (jobj ~[['mode' s+'skip'] ['contacts' s+'bad']]))
  =/  plan=import-plan:cimp  [~ ~ 2 1 3 0 6]
  =/  sum=json  (encode-summary:cimp plan)
  ;:  weld
    (expect:test !>(?=(%& -.ok-req)))
    (expect:test !>(?=(%| -.bad-mode)))
    (expect:test !>(?=(%| -.no-arr)))
    (expect-eq:test !>(`json`n+'2') !>((fall (~(get by (json-map:cimp sum)) 'created') ~)))
    (expect-eq:test !>(`json`n+'1') !>((fall (~(get by (json-map:cimp sum)) 'updated') ~)))
    (expect-eq:test !>(`json`n+'3') !>((fall (~(get by (json-map:cimp sum)) 'skipped') ~)))
    (expect-eq:test !>(`json`n+'6') !>((fall (~(get by (json-map:cimp sum)) 'total') ~)))
  ==
--
