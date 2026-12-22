/<  tools  /lib/tools.hoon
/<  sfs    /lib/sandbox-fs.hoon
::  sandbox-browse: list subdirectories and files strictly inside /apps/ai-apps
::
!:
^-  tool:tools
|%
++  name  'sandbox_browse'
++  description  'List subdirectories and files strictly inside /apps/ai-apps (sandboxed AI app workspace; all paths outside /apps/ai-apps are denied).'
++  parameters
  ^-  (map @t parameter-def:tools)
  (malt ~[['path' [%string 'Directory path inside /apps/ai-apps (optional; default: "/apps/ai-apps")']]])
++  required  ~
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  =/  raw=@t
    (fall (~(deg jo:json-utils [%o args.st]) /path so:dejs:format) sandbox-root-txt:sfs)
  =/  ok=(each path @t)  (validate-dir-path:sfs raw)
  ?:  ?=(%| -.ok)
    (pure:m [%error p.ok])
  =/  pax=path  p.ok
  ;<  got=(unit view:nexus)  bind:m  (peek-soft:io [%& %| pax] ~)
  ?.  ?=([~ %ball *] got)
    ?:  =(sandbox-root:sfs pax)
      (pure:m [%text '/apps/ai-apps\0a  (empty — no apps created yet)'])
    (pure:m [%error (crip "Directory not found: {(spud pax)}")])
  =/  sub-dirs=(list @ta)  (sort ~(tap in ~(key by dir.ball.u.got)) aor)
  =/  files=(list @ta)
    ?~  fil.ball.u.got  ~
    (sort ~(tap in ~(key by contents.u.fil.ball.u.got)) aor)
  =/  dir-text=tape
    ?~  sub-dirs  ""
    %-  zing
    %+  turn  sub-dirs
    |=(d=@ta "\0a  {(trip d)}/")
  =/  file-text=tape
    ?~  files  ""
    %-  zing
    %+  turn  files
    |=(f=@ta "\0a  {(trip f)}")
  ?:  &(?=(~ sub-dirs) ?=(~ files))
    (pure:m [%text (crip "{(spud pax)}\0a  (empty)")])
  (pure:m [%text (crip "{(spud pax)}{dir-text}{file-text}")])
--
