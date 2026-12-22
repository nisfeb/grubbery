/<  tools  /lib/tools.hoon
/<  sfs    /lib/sandbox-fs.hoon
::  sandbox-list-apps: list all AI-generated apps under /apps/ai-apps
::  with slug, title, description, entry file, and launch URL.
::
!:
^-  tool:tools
|%
++  name  'sandbox_list_apps'
++  description  'List all AI-generated applications saved under /apps/ai-apps/.'
++  parameters
  ^-  (map @t parameter-def:tools)
  ~
++  required  ~
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  got=(unit view:nexus)  bind:m  (peek-soft:io [%& %| sandbox-root:sfs] ~)
  ?.  ?=([~ %ball *] got)
    (pure:m [%text '[]'])
  =/  slugs=(list @ta)  (sort ~(tap in ~(key by dir.ball.u.got)) aor)
  =/  items=(list json)
    %+  murn  slugs
    |=  slug=@ta
    ^-  (unit json)
    =/  vs=(each @ta @t)  (validate-slug:sfs slug)
    ?.  ?=(%& -.vs)  ~
    =/  sub=(unit ball:tarball)  (~(get by dir.ball.u.got) slug)
    ?~  sub  ~
    =/  files=(list [rail:tarball sang:tarball])  ~(tap ba:tarball u.sub)
    =/  has-index=?
      %+  lien  files
      |=([r=rail:tarball *] &(=(~ path.r) =('index.html' name.r)))
    =/  manifest=(unit json)
      ?~  fil.u.sub  ~
      =/  mf  (~(get by contents.u.fil.u.sub) %'manifest.json')
      ?~  mf  ~
      ?:  (is-boom:tarball sang.u.mf)  ~
      =/  =sage:tarball  (need-sage:tarball sang.u.mf)
      ?:  =(%json name.p.sage)
        (mole |.(!<(json q.sage)))
      ?.  =(%mime name.p.sage)  ~
      =/  mm=(unit mime)  (mole |.(!<(mime q.sage)))
      ?~  mm  ~
      (de:json:html q.q.u.mm)
    =/  get-mf
      |=  k=@t
      ^-  @t
      ?~  manifest  ''
      ?.  ?=([%o *] u.manifest)  ''
      =/  v=(unit json)  (~(get by p.u.manifest) k)
      ?~  v  ''
      ?.  ?=([%s *] u.v)  ''
      p.u.v
    =/  valid-files=(list [rail:tarball sang:tarball])
      %+  skim  files
      |=  [r=rail:tarball s=sang:tarball]
      ?&  !(is-boom:tarball s)
          (levy path.r |=(seg=@ta &((valid-segment:sfs (trip seg)) !(has-sensitive-token:sfs seg))))
          =/  vf=(each @ta @t)  (validate-filename:sfs name.r |)
          ?=(%& -.vf)
      ==
    =/  title=@t
      =/  t=@t  (clean-meta:sfs (get-mf 'title') 80)
      ?:(=('' t) slug t)
    =/  desc=@t  (clean-meta:sfs (get-mf 'description') 240)
    =/  entry=@t
      =/  ve=(unit @ta)  (validate-manifest-entry:sfs (get-mf 'entry'))
      ?^  ve  u.ve
      ?:(has-index 'index.html' '')
    :-  ~
    %-  pairs:enjs:format
    :~  ['slug' s+slug]
        ['title' s+title]
        ['description' s+desc]
        ['path' s+(rap 3 '/apps/ai-apps/' slug ~)]
        ['url' s+(rap 3 '/apps/grubbery/ai-apps/' slug ~)]
        ['entry' s+entry]
        ['file_count' (numb:enjs:format (lent valid-files))]
    ==
  (pure:m [%text (en:json:html [%a items])])
--
