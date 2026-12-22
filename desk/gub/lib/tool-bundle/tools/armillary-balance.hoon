/<  tools  /lib/tools.hoon
/<  arm    /lib/armillary-mcp.hoon
!:
^-  tool:tools
|%
++  name  'armillary_balance'
++  description
  ^~  %-  crip
  ;:  weld
    "View current Armillary AI inference credit balance (formatted USD and microdollars), "
    "low-balance status, free/self-hosted status, and available top-up plans."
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
    (pure:m [%error 'Armillary is not installed or its balance could not be read'])
  =/  out=json
    %-  pairs:enjs:format
    :~  ['vendor' s+vendor.u.st]
        ['free' b+free.u.st]
        ['funded' b+funded.u.st]
        ['closed' b+closed.u.st]
        ['low_balance' b+low-balance.u.st]
        ['balance_micro' (en-sd:arm balance.u.st)]
        ['balance_text' s+balance-text.u.st]
        ['plans' a+plans.u.st]
        ['topup_url' s+'/apps/armillary']
    ==
  (pure:m [%text (en:json:html out)])
--
