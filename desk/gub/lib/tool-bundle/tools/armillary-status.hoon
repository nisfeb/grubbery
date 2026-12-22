/<  tools  /lib/tools.hoon
/<  arm    /lib/armillary-mcp.hoon
!:
^-  tool:tools
|%
++  name  'armillary_status'
++  description
  ^~  %-  crip
  ;:  weld
    "Retrieve Armillary AI inference account and configuration info (vendor, mode, "
    "configured/funded status, active and suggested models, available top-up plans). "
    "Never exposes API keys, provider secrets, or billing tokens."
  ==
++  parameters  *(map @t parameter-def:tools)
++  required  ~
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st=(unit [vendor=@t mode=@t configured=? funded=? free=? closed=? low-balance=? balance=@sd balance-text=@t model=@t plans=(list json) suggested=json search-offered=?])
    bind:m  read-state:arm
  ?~  st
    (pure:m [%error 'Armillary is not installed or its state could not be read'])
  =/  out=json
    %-  pairs:enjs:format
    :~  ['installed' b+%.y]
        ['vendor' s+vendor.u.st]
        ['mode' s+mode.u.st]
        ['configured' b+configured.u.st]
        ['funded' b+funded.u.st]
        ['free' b+free.u.st]
        ['closed' b+closed.u.st]
        ['low_balance' b+low-balance.u.st]
        ['balance_micro' (en-sd:arm balance.u.st)]
        ['balance_text' s+balance-text.u.st]
        ['model' s+model.u.st]
        ['search_offered' b+search-offered.u.st]
        ['plans' a+plans.u.st]
        ['suggested' suggested.u.st]
        ['app_url' s+'/apps/armillary']
    ==
  (pure:m [%text (en:json:html out)])
--
