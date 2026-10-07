"""Offline Basket behavior examples; not a backend, vault, fetcher or email sender.

Pure functions make disputed release semantics testable. Persistence, provider
reconciliation, network validation and encryption must be implemented separately.
"""
from __future__ import annotations
from dataclasses import dataclass, replace
from datetime import datetime, date, timedelta, time, timezone
from decimal import Decimal
from hashlib import sha256
import json
from typing import Mapping, Sequence
from zoneinfo import ZoneInfo

class ContractError(ValueError):
    """Invalid input; callers must not infer a permissive default."""

def aware(value: datetime) -> datetime:
    if not isinstance(value, datetime) or value.tzinfo is None or value.utcoffset() is None:
        raise ContractError('timezone-aware datetime required')
    return value

def minor(value: int) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= 9007199254740991:
        raise ContractError('bounded nonnegative integer minor units required')
    return value

def local_identity(retailer_id: str, product_key: str, variant_key: str) -> str:
    if not all(isinstance(x, str) and x.strip() for x in (retailer_id, product_key, variant_key)):
        raise ContractError('retailer/product/variant namespace required')
    return sha256(json.dumps([retailer_id,product_key,variant_key],separators=(',',':')).encode()).hexdigest()

def authorize_operation(manifest: Mapping, operation: str, *, owned: bool, role: str = "shopper") -> None:
    if operation not in manifest.get('allowed_operations',[]):
        raise ContractError('release_disabled')
    required_roles = manifest.get('operation_roles', {}).get(operation)
    if required_roles and role not in required_roles:
        raise ContractError('forbidden_role')
    if not owned:
        raise ContractError('forbidden')

def freshness(last_success: datetime | None, now: datetime, failures: int) -> str:
    aware(now)
    if isinstance(failures, bool) or not isinstance(failures,int) or failures < 0:
        raise ContractError('invalid failure count')
    if last_success is None:return 'unknown'
    age = now-aware(last_success)
    if age < timedelta(0):return 'unknown'
    if failures >= 2 or age > timedelta(hours=72):return 'stale'
    return 'fresh' if age <= timedelta(hours=24) else 'recent'

def qualify_observation(*, price: int | None, currency: str | None, variant_confirmed: bool,
                        conflict: bool, context_matches: bool, method: str,
                        previous_price: int | None = None, previous_currency: str | None = None,
                        independently_corroborated: bool = False) -> tuple[str,str]:
    if price is None or currency is None:return ('quarantined','low')
    minor(price)
    if not isinstance(currency,str) or len(currency)!=3 or not currency.isascii() or not currency.isalpha() or currency.upper()!=currency:
        return ('rejected','low')
    if not variant_confirmed or not context_matches or conflict:return ('quarantined','low')
    if previous_currency and previous_currency != currency:return ('quarantined','low')
    if previous_price is not None:
        minor(previous_price)
        if previous_price == 0 and price != 0:return ('quarantined','low')
        if previous_price and Decimal(abs(price-previous_price))/Decimal(previous_price) > Decimal('0.70'):
            return ('quarantined','low')
    if method not in ('feed','structured_page','adapter','browser','manual'):return ('rejected','low')
    if method in ('feed','structured_page') or independently_corroborated:return ('accepted','high')
    if method in ('adapter','browser','manual'):return ('accepted','medium')
    return ('quarantined','low')

@dataclass(frozen=True)
class WatchState:
    watch_id: str
    rule_version: int
    floor_minor: int | None
    currency: str
    last_seen_at: datetime | None = None
    last_stock: str = 'unknown'
    last_price_minor: int | None = None
    active: bool = True
    tracking_confirmed: bool = True
    seen_episode_keys: frozenset[str] = frozenset()

@dataclass(frozen=True)
class WatchEvent:
    key: str
    reasons: tuple[str,...]
    price_minor: int
    baseline_minor: int | None
    observed_at: datetime

def evaluate(state: WatchState, *, price: int, currency: str, stock: str,
             observed_at: datetime, now: datetime, observation_id: str,
             accepted: bool = True, confidence: str = 'high', failures: int = 0,
             any_drop: bool = True, target_minor: int | None = None,
             restock: bool = True) -> tuple[WatchState, WatchEvent | None]:
    minor(price);aware(observed_at);aware(now)
    if stock not in ('in_stock','out_of_stock','preorder','backorder','unknown'):raise ContractError('invalid stock')
    if target_minor is not None:minor(target_minor)
    if state.floor_minor is not None:minor(state.floor_minor)
    if (not state.active or not state.tracking_confirmed or not accepted or confidence not in ('high','medium')
        or state.currency!=currency or freshness(observed_at,now,failures)!='fresh'):
        return state,None
    if state.last_seen_at is not None and observed_at <= aware(state.last_seen_at):return state,None
    baseline = state.floor_minor
    reasons=[]
    # Price can be watched while OOS; stock is always shown, never inferred in-stock.
    if baseline is not None and any_drop and price < baseline:reasons.append('any_drop')
    if target_minor is not None and state.last_price_minor is not None and state.last_price_minor>target_minor and price<=target_minor:
        reasons.append('target')
    if restock and state.last_stock=='out_of_stock' and stock=='in_stock':reasons.append('restock')
    updated=replace(state,last_seen_at=observed_at,last_stock=stock,last_price_minor=price,
                    floor_minor=price if baseline is None else baseline)
    if not reasons:return updated,None
    raw=[state.watch_id,state.rule_version,observation_id,sorted(reasons)]
    key=sha256(json.dumps(raw,separators=(',',':')).encode()).hexdigest()
    if key in state.seen_episode_keys:return updated,None
    updated=replace(updated,seen_episode_keys=state.seen_episode_keys|{key},
                    floor_minor=min(price,baseline) if baseline is not None else price)
    return updated,WatchEvent(key,tuple(reasons),price,baseline,observed_at)

def reminder_schedule(*, item_id: str, revision: int, expiry_date: str | None,
                      expiry_instant: datetime | None, timezone_name: str,
                      now: datetime, windows: Sequence[int]=(14,7,3,1),
                      local_hour: int=9, active: bool=True, muted: bool=False) -> list[dict]:
    aware(now)
    if revision<1 or not item_id:raise ContractError('identity/revision required')
    if expiry_date and expiry_instant:raise ContractError('one expiry representation required')
    if not 0<=local_hour<=23:raise ContractError('invalid local hour')
    if any(isinstance(x,bool) or not isinstance(x,int) or not 0<=x<=365 for x in windows):raise ContractError('invalid window')
    if len(set(windows))!=len(windows):raise ContractError('duplicate windows')
    zone=ZoneInfo(timezone_name)
    if not active or muted or (not expiry_date and expiry_instant is None):return []
    if expiry_date:
        end_day=date.fromisoformat(expiry_date)
        expiry=datetime.combine(end_day+timedelta(days=1),time.min,zone)
    else:
        expiry=aware(expiry_instant).astimezone(zone)
        end_day=expiry.date()
    if now>=expiry:return []
    rows=[];past=[]
    for window in sorted(windows,reverse=True):
        at=datetime.combine(end_day-timedelta(days=window),time(local_hour),zone)
        if at>=expiry:continue
        rec={'item_id':item_id,'revision':revision,'window_days':window,'at':at.isoformat(),
             'key':f'{item_id}:{revision}:{window}:email','catch_up':False}
        if at < now:past.append(rec)
        else:rows.append(rec)
    if past:
        latest=max(past,key=lambda r:datetime.fromisoformat(r['at']))
        latest={**latest,'at':now.isoformat(),'catch_up':True}
        rows.insert(0,latest)
    return rows

def reminder_dispatch_allowed(job_revision: int,current_revision: int,status: str,muted: bool,
                              expires_at: datetime | None,now: datetime) -> bool:
    aware(now)
    return (job_revision==current_revision and status=='active' and not muted and
            expires_at is not None and now<aware(expires_at))

def value_breakdown(item_minor: int, immediate_discount_minor: int, shipping_minor: int | None,
                    tax_minor: int | None, *, purchased_tender_minor: int=0,
                    promotional_tender_minor: int=0, future_benefits: Sequence[Mapping]=(),
                    consumed_origin_ids: Sequence[str]=()) -> dict:
    for x in (item_minor,immediate_discount_minor,purchased_tender_minor,promotional_tender_minor):minor(x)
    if immediate_discount_minor>item_minor:raise ContractError('discount exceeds item')
    if shipping_minor is not None:minor(shipping_minor)
    if tax_minor is not None:minor(tax_minor)
    seen=set(consumed_origin_ids)
    if len(seen)!=len(consumed_origin_ids):raise ContractError('duplicate consumed value origin')
    future=0
    for b in future_benefits:
        origin=b.get('origin_id')
        if not origin or origin in seen:raise ContractError('duplicate value origin or earning/redemption double count')
        seen.add(origin);future+=minor(b['amount_minor'])
    subtotal=item_minor-immediate_discount_minor
    complete=shipping_minor is not None and tax_minor is not None
    total=subtotal+shipping_minor+tax_minor if complete else None
    if total is not None and purchased_tender_minor+promotional_tender_minor>total:raise ContractError('tender exceeds charge')
    return {'item_after_discount_minor':subtotal,'checkout_total_minor':total,
            'new_external_payment_minor':None if total is None else total-purchased_tender_minor-promotional_tender_minor,
            'owned_purchased_value_consumed_minor':purchased_tender_minor,
            'owned_promotional_value_consumed_minor':promotional_tender_minor,
            'future_conditional_face_value_minor':future,
            'face_value_scenario_minor':None if total is None else total-future,
            'complete':complete,'economic_cost_is_user_valued':True}

def compatible_routes(route_ids: Sequence[str], allowed_combinations: Sequence[frozenset[str]]=()) -> bool:
    # A supplied combination is a reference permission decision, not merchant truth.
    chosen=frozenset(route_ids)
    if len(chosen)!=len(route_ids):raise ContractError('duplicate route')
    return len(chosen)<=1 or chosen in allowed_combinations

def beta_decision(activation: Decimal, retention: Decimal, alert_value: Decimal, reliability: Decimal,
                  *, critical_defect: bool=False) -> str:
    rates=[activation,retention,alert_value,reliability]
    if any(not isinstance(x,Decimal) or not x.is_finite() or not 0<=x<=1 for x in rates):raise ContractError('finite decimal rates required')
    if critical_defect:return 'blocked_critical_defect'
    if reliability < Decimal('.70') or alert_value < Decimal('.10'):return 'pause_or_narrow'
    if reliability < Decimal('.90'):return 'hold_iterate_reliability'
    passed=sum([activation>=Decimal('.40'),retention>=Decimal('.25'),alert_value>=Decimal('.20'),reliability>=Decimal('.90')])
    return 'proceed_source_gate' if passed>=3 else 'iterate_behavior'


def next_reminder_revision(current_revision: int, before: Mapping, after: Mapping) -> int:
    """Reference revision rule; code/title edits do not recreate delivered reminders."""
    if isinstance(current_revision, bool) or not isinstance(current_revision, int) or current_revision < 1:
        raise ContractError('invalid schedule revision')
    scheduling_fields = ('expiry', 'reminder_days', 'reminder_local_hour', 'reminder_channel')
    changed = any(before.get(k) != after.get(k) for k in scheduling_fields)
    return current_revision + int(changed)
