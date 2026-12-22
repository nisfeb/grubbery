/<  tools  /lib/tools.hoon
/<  arm    /lib/armillary-mcp.hoon
!:
^-  tool:tools
|%
++  name  'armillary_topup'
++  description
  ^~  %-  crip
  ;:  weld
    "Queue an Armillary balance top-up checkout (Stripe card or BTCPay Bitcoin) "
    "for a USD amount or plan id; the owner completes payment in /apps/armillary. "
    "Financial transaction: Grubbery AI ALWAYS requires explicit user confirmation before invoking this tool."
  ==
++  parameters
  ^-  (map @t parameter-def:tools)
  %-  ~(gas by *(map @t parameter-def:tools))
  :~  ['amount_usd' [%number 'Top-up amount in whole USD dollars (e.g. 5, 10, 25; max 500). Omit if using plan_id.']]
      ['plan_id' [%string 'Optional Armillary plan id (from armillary_status plans). Omit if using amount_usd.']]
      ['rail' [%string 'Payment rail: "stripe" (default, card) or "btcpay" (Bitcoin)']]
  ==
++  required  ~
++  handler
  ^-  tool-handler:tools
  =/  m  (fiber:fiber:nexus ,tool-result:tools)
  ^-  form:m
  ;<  st-tool=tool-state:tools  bind:m  (get-state-as:io ,tool-state:tools)
  ;<  st=(unit [vendor=@t mode=@t configured=? funded=? free=? closed=? low-balance=? balance=@sd balance-text=@t model=@t plans=(list json) suggested=json search-offered=?])
    bind:m  read-state:arm
  ?~  st
    (pure:m [%error 'Armillary is not installed or unavailable'])
  ?:  =('' vendor.u.st)
    (pure:m [%error 'Armillary vendor is not configured'])
  ?:  free.u.st
    (pure:m [%error 'Armillary account is free (self-hosted); no top-up is needed'])
  ?:  closed.u.st
    (pure:m [%error 'Armillary account is closed'])
  =/  rail=@t  (gs:arm [%o args.st-tool] 'rail')
  =?  rail  =('' rail)  'stripe'
  ?.  |(=('stripe' rail) =('btcpay' rail))
    (pure:m [%error 'rail must be "stripe" or "btcpay"'])
  =/  plan=@t  (gs:arm [%o args.st-tool] 'plan_id')
  =/  has-amt=?  (~(has by args.st-tool) 'amount_usd')
  =/  amt-usd=(unit @ud)  (gn:arm [%o args.st-tool] 'amount_usd')
  ?:  &(has-amt ?=(~ amt-usd))
    (pure:m [%error 'amount_usd must be a whole positive integer (1-500)'])
  ?:  &(!=('' plan) has-amt)
    (pure:m [%error 'Provide either amount_usd or plan_id, not both'])
  ?:  &(=('' plan) !has-amt)
    (pure:m [%error 'Provide either amount_usd (e.g. 10) or plan_id'])
  ?:  &(!=('' plan) !(lien plans.u.st |=(p=json =(plan (gs:arm p 'id')))))
    (pure:m [%error (cat 3 'Unknown Armillary plan_id: ' plan)])
  ?:  &(?=(^ amt-usd) |(=(0 u.amt-usd) (gth u.amt-usd 500)))
    (pure:m [%error 'amount_usd must be between 1 and 500'])
  =/  amount-micro=@ud
    ?~(amt-usd 0 (mul u.amt-usd 1.000.000))
  ;<  eny=@uvJ  bind:m  get-entropy:io
  =/  nonce=@t  (scot %uv (end [3 8] eny))
  =/  payload=json
    %-  pairs:enjs:format
    :~  ['op' s+'checkout']
        ['rail' s+rail]
        ['plan' s+plan]
        ['amount' (numb:enjs:format amount-micro)]
        ['nonce' s+nonce]
    ==
  =/  op=json
    %-  pairs:enjs:format
    :~  ['op' s+'note-op']
        ['nonce' s+nonce]
        ['payload' payload]
        ['sent' b+%.n]
    ==
  ;<  err=(unit tang)  bind:m
    (poke-soft:io [%& %& base:arm %'main.sig'] [[/ %json] op])
  ?^  err
    (pure:m [%error (cat 3 'Armillary refused checkout request: ' (render-tang:build u.err))])
  =/  fields=(list [@t json])
    :~  ['ok' b+%.y]
        ['queued' b+%.y]
        ['vendor' s+vendor.u.st]
        ['rail' s+rail]
        ['plan' s+plan]
        ['nonce' s+nonce]
        ['status_endpoint' s+(cat 3 '/apps/armillary/api/checkout/' nonce)]
        ['billing_url' s+'/apps/armillary']
        ['note' s+'Checkout request queued in Armillary. Open /apps/armillary (or poll status_endpoint) to complete payment.']
    ==
  =?  fields  =('' plan)
    %+  weld  fields
    :~  ['amount_micro' (numb:enjs:format amount-micro)]
        ['amount_text' s+(format-usd:arm (sun:si amount-micro) %.n)]
    ==
  (pure:m [%text (en:json:html (pairs:enjs:format fields))])
--
