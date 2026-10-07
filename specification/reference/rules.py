"""Selected executable invariants, not production domain services.

This module intentionally has no network, credentials, database, model or payment
interface. Tests demonstrate rule semantics; they do not qualify merchant data,
authorization implementations, distributed transactions or production behavior.
"""
from __future__ import annotations
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
from typing import Any, Mapping
import json
import re

class RuleError(ValueError):
    """Invalid or insufficient input for a reference rule."""

def minor(value: Any, *, name: str = 'amount', allow_none: bool = False) -> int | None:
    if value is None and allow_none:
        return None
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        raise RuleError(f'{name} must be a nonnegative integer minor-unit amount')
    return value

def currency(value: str) -> str:
    if not isinstance(value, str) or not re.fullmatch(r'[A-Z]{3}', value):
        raise RuleError('currency must be a three-letter uppercase code')
    return value

def utc(value: str | datetime) -> datetime:
    try:
        t = datetime.fromisoformat(value.replace('Z','+00:00')) if isinstance(value,str) else value
        if not isinstance(t, datetime) or t.tzinfo is None or t.utcoffset() is None:
            raise RuleError('timestamp requires a timezone')
        return t.astimezone(timezone.utc)
    except (ValueError, TypeError, AttributeError) as exc:
        raise RuleError('invalid timezone-aware timestamp') from exc

def request_hash(value: Mapping[str, Any]) -> str:
    try:
        payload = json.dumps(value, sort_keys=True, separators=(',',':'), allow_nan=False)
    except (TypeError, ValueError) as exc:
        raise RuleError('request is not finite JSON') from exc
    return sha256(payload.encode()).hexdigest()

def check_idempotency(stored_hash: str | None, request: Mapping[str, Any]) -> str:
    h=request_hash(request)
    if stored_hash is not None and stored_hash != h:
        raise RuleError('idempotency key reused with different payload')
    return h

def policy_allows(policy: Mapping[str, Any], *, method: str, use: str,
                  audience: str, fields: set[str], now: datetime) -> bool:
    try:
        return bool(policy.get('status') == 'active'
                    and utc(policy['starts_at']) <= utc(now) < utc(policy['valid_until'])
                    and method in policy.get('allowed_methods', [])
                    and use in policy.get('allowed_uses', [])
                    and audience == policy.get('audience')
                    and fields <= set(policy.get('field_allowlist', [])))
    except (KeyError, TypeError, RuleError):
        return False  # Invalid policy never grants permission.

HARD_ATTRIBUTES = ('brand','model','region','capacity','size','color','pack_count','bundle_contents','condition','instance_id')
def identity_relation(a: Mapping[str, Any], b: Mapping[str, Any]) -> tuple[str, list[str]]:
    """Conservative tiny resolver. Missing/conflicting evidence does not auto-merge.

    Inputs must already use normalized units/names. This is not a trained resolver.
    Equal identifiers require corroborating model/brand and nonconflicting attributes.
    """
    conflicts=[k for k in HARD_ATTRIBUTES if a.get(k) is not None and b.get(k) is not None and a[k]!=b[k]]
    if conflicts:
        if set(conflicts) <= {'color','size','capacity'} and a.get('brand') and a.get('model') and a.get('brand')==b.get('brand') and a.get('model')==b.get('model'):
            return 'same_model', conflicts
        return 'different', conflicts
    required=('brand','model','region','pack_count','condition')
    if any(a.get(k) is None or b.get(k) is None for k in required):
        return 'unresolved', []
    # An attribute only present on one side may hide a variant contradiction.
    if any((a.get(k) is None) != (b.get(k) is None) for k in HARD_ATTRIBUTES):
        return 'unresolved', []
    ids_a=a.get('identifiers',{}); ids_b=b.get('identifiers',{})
    shared=set(ids_a) & set(ids_b)
    if any(ids_a[k]!=ids_b[k] for k in shared):
        return 'unresolved', ['identifier_conflict']
    if any(ids_a[k] and ids_a[k]==ids_b[k] for k in shared):
        return 'same_variant', []
    return 'unresolved', []

@dataclass(frozen=True)
class QuoteResult:
    currency: str
    subtotal_minor: int
    discount_minor: int
    cash_due_minor: int | None
    conditional_return_minor: int
    unknown_fields: tuple[str,...]
    completeness: str

def calculate_quote(*, unit_minor: int, quantity: int, currency_code: str,
                    discount_bps: int=0, shipping_minor: int | None=0,
                    tax_minor: int | None=0, fee_minor: int | None=0,
                    conditional_return_minor: int=0) -> QuoteResult:
    unit=minor(unit_minor); cur=currency(currency_code)
    if isinstance(quantity,bool) or not isinstance(quantity,int) or quantity<1:
        raise RuleError('quantity must be a positive integer')
    if isinstance(discount_bps,bool) or not isinstance(discount_bps,int) or not 0<=discount_bps<=10000:
        raise RuleError('discount_bps outside [0,10000]')
    cashback=minor(conditional_return_minor,name='conditional return')
    subtotal=unit*quantity
    discount=int((Decimal(subtotal)*Decimal(discount_bps)/Decimal(10000)).quantize(Decimal('1'),rounding=ROUND_HALF_UP))
    costs={'shipping':minor(shipping_minor,allow_none=True),'tax':minor(tax_minor,allow_none=True),'fee':minor(fee_minor,allow_none=True)}
    unknown=tuple(k for k,v in costs.items() if v is None)
    cash=None if unknown else subtotal-discount+sum(costs.values())
    return QuoteResult(cur,subtotal,discount,cash,cashback,unknown,'incomplete' if unknown else 'complete')

def promo_eligible(rule: Mapping[str, Any], *, subtotal_minor: int, now: datetime,
                   owner_id: str | None, memberships: set[str], applied_codes: set[str]) -> bool:
    subtotal=minor(subtotal_minor)
    if rule.get('verified') is not True or utc(now)>=utc(rule['expires_at']):return False
    if rule.get('owner_id') is not None and owner_id != rule['owner_id']:return False
    if subtotal < minor(rule.get('minimum_minor',0)):return False
    if not set(rule.get('required_memberships',[])) <= memberships:return False
    if set(rule.get('exclusive_with',[])) & applied_codes:return False
    if applied_codes and rule.get('stackability') != 'allowed':return False
    return True

def watch_qualifies(rule: Mapping[str, Any], quote: QuoteResult, *, variant_id: str,
                    in_stock: bool | None, now: datetime) -> bool:
    # A normalized simple price-watch case; the recursive API grammar is not executed here.
    if rule.get('state') not in ('ACTIVE','VERIFYING'):return False
    if utc(now)>=utc(rule['expires_at']):return False
    if variant_id not in rule.get('target_ids',[]):return False
    if currency(rule['currency']) != quote.currency:return False
    if in_stock is not True:return False
    if rule.get('condition')=='back_in_stock':return True
    basis=rule.get('price_basis')
    if basis=='cash_due':value=quote.cash_due_minor
    elif basis=='item':value=quote.subtotal_minor-quote.discount_minor
    else:raise RuleError('conditional economic value requires a separate authorized valuation model')
    if value is None:return False
    threshold=minor(rule['threshold_minor'])
    if rule.get('condition')=='below':return value<threshold
    if rule.get('condition')=='at_or_below':return value<=threshold
    raise RuleError('unsupported predicate')

def episode_key(watch_id: str, version: int, subject: str, episode_id: str) -> str:
    return request_hash({'watch_id':watch_id,'version':version,'subject':subject,'episode_id':episode_id})

def rank_complete_offers(offers: list[dict[str,Any]]) -> tuple[list[dict[str,Any]],list[dict[str,Any]]]:
    """One-currency exact cash-due ranking; commission intentionally ignored."""
    complete=[]; incomplete=[]; currencies={currency(o['currency']) for o in offers}
    if len(currencies)>1:raise RuleError('mixed-currency ranking requires explicit FX basis')
    for o in offers:
        amount=minor(o.get('cash_due_minor'),allow_none=True)
        (complete if o.get('exact_match') is True and o.get('completeness')=='complete' and amount is not None else incomplete).append(o)
    return sorted(complete,key=lambda o:(o['cash_due_minor'],o['offer_id'])), incomplete

PURCHASE_TRANSITIONS={
 'DRAFT':{'PREPARING','CANCELED'},'PREPARING':{'QUOTED','FAILED','CANCELED'},
 'QUOTED':{'AWAITING_APPROVAL','REQUOTE_REQUIRED','CANCELED'},
 'AWAITING_APPROVAL':{'APPROVED','DENIED','REQUOTE_REQUIRED','CANCELED'},
 'APPROVED':{'RESERVED','REQUOTE_REQUIRED','CANCELED'},
 'RESERVED':{'SUBMITTING','REQUOTE_REQUIRED','CANCELED'},
 'SUBMITTING':{'CONFIRMED','OUTCOME_UNKNOWN','FAILED'},
 'OUTCOME_UNKNOWN':{'CONFIRMED','FAILED'}, # Only after independent reconciliation.
 'REQUOTE_REQUIRED':{'PREPARING','CANCELED'},'CONFIRMED':set(),
 'FAILED':set(),'DENIED':set(),'CANCELED':set()
}
def purchase_transition(current: str, target: str, *, reconciled: bool=False) -> str:
    if target not in PURCHASE_TRANSITIONS.get(current,set()):raise RuleError('invalid purchase transition')
    if current=='OUTCOME_UNKNOWN' and not reconciled:raise RuleError('reconciliation required')
    return target

def authorize_purchase(*, quote: Mapping[str,Any], approval: Mapping[str,Any], now: datetime,
                       expected_quote_hash: str, intent_id: str, available_budget_minor: int) -> int:
    """Pure preflight example, NOT atomic reservation, authentication or execution."""
    if quote.get('completeness')!='complete' or quote.get('invalidated'):raise RuleError('quote not executable')
    if utc(now)>=utc(quote['expires_at']) or utc(now)>=utc(approval['expires_at']):raise RuleError('expired quote or approval')
    if approval.get('revoked'):raise RuleError('approval revoked')
    if approval.get('intent_id')!=intent_id:raise RuleError('wrong intent')
    if quote.get('quote_hash') != expected_quote_hash or approval.get('quote_hash') != expected_quote_hash:raise RuleError('quote hash mismatch')
    if currency(quote['currency']) != currency(approval['currency']):raise RuleError('currency mismatch')
    amount=minor(quote['cash_due_minor']); cap=minor(approval['max_cash_due_minor'])
    if amount>cap or amount>minor(available_budget_minor):raise RuleError('amount exceeds authorization or budget')
    return amount

def workload(*, active_contexts: int, checks_daily: int, cold_contexts: int,
             cold_interval_days: int, days: int, browser_share: Decimal,
             browser_seconds: int, artifact_bytes: int) -> dict[str,Decimal]:
    vals=[active_contexts,checks_daily,cold_contexts,days,browser_seconds,artifact_bytes]
    for v in vals:minor(v)
    if not isinstance(cold_interval_days,int) or isinstance(cold_interval_days,bool) or cold_interval_days<=0:raise RuleError('invalid cold interval')
    if not browser_share.is_finite() or not Decimal(0)<=browser_share<=Decimal(1):raise RuleError('invalid browser share')
    total=Decimal(active_contexts*checks_daily*days)+Decimal(cold_contexts*days)/Decimal(cold_interval_days)
    return {'checks':total,'browser_hours':total*browser_share*Decimal(browser_seconds)/Decimal(3600),'artifact_GB':total*Decimal(artifact_bytes)/Decimal(10**9)}
