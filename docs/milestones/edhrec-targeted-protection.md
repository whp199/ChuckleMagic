# EDHREC targeted protection and evasion

Plaza of Heroes and Shizo now require legendary creature targets. Plaza pays
its tap, exile and mana costs before responses and grants both protections;
Shizo grants fear, which the blocker checks enforce. Access Tunnel checks
current power before payment and again at resolution. Once its grant resolves,
subsequent growth does not remove unblockability. Targeted grants retain the
target's battlefield visit across priority, copying and captures.

Shadowspear removes hexproof and indestructible from opposing permanents,
including lands, without targeting. Phased permanents are excluded. Temporary
keyword losses carry timestamps so later grants and Equipment attachments can
restore a keyword; older grants stay suppressed. Cleanup removes the loss.

Fifteen behavioral tests cover four-seat payments, invalid targets, changed
power, changed legendary status, returned targets, fear blockers, destruction,
keyword timing and cleanup. All four cards pass real browser controls, including
invalid clicks before payment and a restored Plaza activation. Full suite:
9,433 passing tests plus one expected failure. Lint/build pass with standing
warnings. The top-1000 report has 1,519/1,764 served effect rows and 202 cards
with gaps. Release remains 0.14.0 while completion work continues.
