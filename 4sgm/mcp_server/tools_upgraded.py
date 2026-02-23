# TODO: DEAD CODE - verify and delete (see optimization plan)
"""Upgraded MCP tools with async, Pydantic validation, and error handling."""

import logging
from datetime import datetime, timedelta
import uuid
from typing import List

from mcp_server.exceptions import (
    ShippingException,
    PricingException,
    CustomerException,
    RFQException,
    ValidationException,
    NotFoundError,
)
from mcp_server.models import (
    ShippingCalculationInput,
    ShippingCalculationResponse,
    CarrierOption,
    ShippingMethodResponse,
    TrackingInput,
    TrackingResponse,
    TrackingEvent,
    DeliveryEstimateInput,
    DeliveryEstimateResponse,
    BulkPricingInput,
    BulkPricingResponse,
    CouponInput,
    CouponResponse,
    PromotionResponse,
    SavingsCalculationInput,
    SavingsCalculationResponse,
    CustomerHistoryInput,
    CustomerHistoryResponse,
    OrderRecord,
    CustomerPreferencesInput,
    CustomerPreferencesResponse,
    SavePreferencesInput,
    CreateRFQInput,
    CreateRFQResponse,
    GetRFQStatusInput,
    GetRFQStatusResponse,
    AcceptRFQInput,
    AcceptRFQResponse,
)
from mcp_server.repositories import (
    ShippingRepository,
    PricingRepository,
    CustomerRepository,
    RFQRepository,
)

logger = logging.getLogger(__name__)


# ============================================================================
# SHIPPING TOOLS
# ============================================================================


async def calculate_shipping(
    input_data: ShippingCalculationInput,
    repository: ShippingRepository,
) -> ShippingCalculationResponse:
    """
    Calculate shipping costs and delivery time for a shipment.

    Validates origin, destination, and weight. Returns multiple carrier options
    with pricing and estimated delivery days. Includes surcharges for special
    routes (e.g., remote areas, long distances).

    Args:
        input_data: Shipping calculation request with origin, destination, weight
        repository: ShippingRepository for data access

    Returns:
        ShippingCalculationResponse with carrier options and costs

    Raises:
        ValidationException: If input validation fails
        ShippingException: If calculation fails
    """
    try:
        # Validate input
        validated_input = ShippingCalculationInput(
            origin=input_data.origin,
            destination=input_data.destination,
            weight_lbs=input_data.weight_lbs,
            dimensions_inches=input_data.dimensions_inches,
        )

        # Calculate shipping (delegate to repository)
        shipping_data = await repository.calculate_shipping(
            origin=validated_input.origin,
            destination=validated_input.destination,
            weight_lbs=validated_input.weight_lbs,
        )

        # Build response
        carriers = [
            CarrierOption(
                carrier=c["carrier"],
                cost=c["cost"],
                estimated_days=c["estimated_days"],
                service_level=c.get("service_level"),
            )
            for c in shipping_data.get("carriers", [])
        ]

        response = ShippingCalculationResponse(
            origin=validated_input.origin,
            destination=validated_input.destination,
            weight_lbs=validated_input.weight_lbs,
            base_cost=shipping_data.get("base_cost", 0),
            final_cost=shipping_data.get("final_cost", 0),
            estimated_days=shipping_data.get("estimated_days", 5),
            carriers=carriers,
        )

        logger.info(f"Shipping calculated: {response.origin} -> {response.destination}")
        return response

    except ValidationException:
        raise
    except Exception as e:
        logger.error(f"Shipping calculation error: {e}")
        raise ShippingException(str(e))


async def get_shipping_methods(
    repository: ShippingRepository,
) -> List[ShippingMethodResponse]:
    """
    Get all available shipping methods.

    Returns current shipping methods with estimated delivery times,
    base costs, and availability status.

    Args:
        repository: ShippingRepository for data access

    Returns:
        List of available shipping methods

    Raises:
        ShippingException: If retrieval fails
    """
    try:
        methods_data = await repository.get_shipping_methods()

        methods = [
            ShippingMethodResponse(
                id=m["id"],
                name=m["name"],
                estimated_days=m["estimated_days"],
                base_cost=m["base_cost"],
                description=m.get("description"),
                is_available=m.get("is_available", True),
            )
            for m in methods_data
        ]

        logger.info(f"Retrieved {len(methods)} shipping methods")
        return methods

    except Exception as e:
        logger.error(f"Shipping methods retrieval error: {e}")
        raise ShippingException(str(e))


async def track_shipment(
    input_data: TrackingInput,
    repository: ShippingRepository,
) -> TrackingResponse:
    """
    Track a shipment status and delivery progress.

    Returns current location, status, estimated delivery date, and
    complete event history for a shipment.

    Args:
        input_data: Tracking request with tracking number
        repository: ShippingRepository for data access

    Returns:
        TrackingResponse with current status and event history

    Raises:
        ValidationException: If tracking number is invalid
        NotFoundError: If shipment not found
        ShippingException: If tracking fails
    """
    try:
        # Validate input
        validated_input = TrackingInput(tracking_number=input_data.tracking_number)

        # Get tracking data
        tracking_data = await repository.track_shipment(validated_input.tracking_number)

        if not tracking_data:
            raise NotFoundError("Shipment", validated_input.tracking_number)

        # Build events
        events = [
            TrackingEvent(
                timestamp=e["timestamp"],
                status=e["status"],
                location=e["location"],
                description=e.get("description"),
            )
            for e in tracking_data.get("events", [])
        ]

        response = TrackingResponse(
            tracking_number=validated_input.tracking_number,
            status=tracking_data.get("status", "unknown"),
            current_location=tracking_data.get("current_location", "Unknown"),
            estimated_delivery=tracking_data.get("estimated_delivery"),
            carrier=tracking_data.get("carrier", "Unknown"),
            events=events,
            is_delivered=tracking_data.get("is_delivered", False),
        )

        logger.info(f"Tracked shipment: {response.tracking_number} - {response.status}")
        return response

    except (ValidationException, NotFoundError):
        raise
    except Exception as e:
        logger.error(f"Shipment tracking error: {e}")
        raise ShippingException(str(e))


async def estimate_delivery(
    input_data: DeliveryEstimateInput,
    repository: ShippingRepository,
) -> DeliveryEstimateResponse:
    """
    Estimate delivery date based on destination and shipping method.

    Returns estimated delivery date and guarantee information
    for a given shipping method.

    Args:
        input_data: Delivery estimate request with destination and method
        repository: ShippingRepository for data access

    Returns:
        DeliveryEstimateResponse with estimated delivery date

    Raises:
        ValidationException: If input validation fails
        ShippingException: If estimation fails
    """
    try:
        # Validate input
        validated_input = DeliveryEstimateInput(
            destination=input_data.destination,
            shipping_method=input_data.shipping_method,
            quantity=input_data.quantity,
        )

        # Get estimate
        estimate_data = await repository.estimate_delivery(
            destination=validated_input.destination,
            shipping_method=validated_input.shipping_method,
        )

        # Parse estimated delivery date
        estimated_days = estimate_data.get("estimated_days", 5)
        delivery_date = datetime.utcnow().date() + timedelta(days=estimated_days)

        response = DeliveryEstimateResponse(
            destination=validated_input.destination,
            shipping_method=validated_input.shipping_method,
            estimated_days=estimated_days,
            estimated_delivery_date=delivery_date,
            guarantee=estimate_data.get("guarantee"),
        )

        logger.info(f"Delivery estimated: {response.destination} in {response.estimated_days} days")
        return response

    except ValidationException:
        raise
    except Exception as e:
        logger.error(f"Delivery estimation error: {e}")
        raise ShippingException(str(e))


# ============================================================================
# PRICING TOOLS
# ============================================================================


async def get_bulk_pricing(
    input_data: BulkPricingInput,
    repository: PricingRepository,
) -> BulkPricingResponse:
    """
    Get bulk order pricing with applicable discounts.

    Returns tiered pricing based on quantity, including unit price,
    total cost, and savings amount.

    Args:
        input_data: Bulk pricing request with product ID and quantity
        repository: PricingRepository for data access

    Returns:
        BulkPricingResponse with pricing details and savings

    Raises:
        ValidationException: If input validation fails
        PricingException: If pricing calculation fails
    """
    try:
        # Validate input
        validated_input = BulkPricingInput(
            product_id=input_data.product_id,
            quantity=input_data.quantity,
        )

        # Get pricing
        pricing_data = await repository.get_bulk_pricing(
            product_id=validated_input.product_id,
            quantity=validated_input.quantity,
        )

        response = BulkPricingResponse(
            product_id=validated_input.product_id,
            quantity=validated_input.quantity,
            base_price=pricing_data.get("base_price", 0),
            discount_rate=pricing_data.get("discount_rate", 0),
            unit_price=pricing_data.get("unit_price", 0),
            total=pricing_data.get("total", 0),
            savings=pricing_data.get("savings", 0),
            tier_name=pricing_data.get("tier_name"),
        )

        logger.info(f"Bulk pricing retrieved: {response.product_id} x {response.quantity}")
        return response

    except ValidationException:
        raise
    except Exception as e:
        logger.error(f"Bulk pricing error: {e}")
        raise PricingException(str(e))


async def apply_coupon(
    input_data: CouponInput,
    repository: PricingRepository,
) -> CouponResponse:
    """
    Apply coupon code to cart and calculate discount.

    Validates coupon code, checks expiration, and calculates
    discount amount and new total.

    Args:
        input_data: Coupon request with code and cart total
        repository: PricingRepository for data access

    Returns:
        CouponResponse with discount details and validation status

    Raises:
        ValidationException: If input validation fails
        PricingException: If coupon application fails
    """
    try:
        # Validate input
        validated_input = CouponInput(
            coupon_code=input_data.coupon_code,
            cart_total=input_data.cart_total,
            customer_id=input_data.customer_id,
        )

        # Apply coupon
        coupon_data = await repository.apply_coupon(
            coupon_code=validated_input.coupon_code,
            cart_total=validated_input.cart_total,
            customer_id=validated_input.customer_id,
        )

        response = CouponResponse(
            coupon_code=validated_input.coupon_code,
            valid=coupon_data.get("valid", False),
            discount_rate=coupon_data.get("discount_rate", 0),
            discount_amount=coupon_data.get("discount_amount", 0),
            new_total=coupon_data.get("new_total", validated_input.cart_total),
            error_message=coupon_data.get("error_message"),
            expires_at=coupon_data.get("expires_at"),
        )

        logger.info(f"Coupon applied: {response.coupon_code} - Valid: {response.valid}")
        return response

    except ValidationException:
        raise
    except Exception as e:
        logger.error(f"Coupon application error: {e}")
        raise PricingException(str(e))


async def get_promotions(
    repository: PricingRepository,
) -> List[PromotionResponse]:
    """
    Get all active promotions.

    Returns current promotional offers with discount rates,
    minimum order requirements, and validity dates.

    Args:
        repository: PricingRepository for data access

    Returns:
        List of active promotions

    Raises:
        PricingException: If retrieval fails
    """
    try:
        promotions_data = await repository.get_promotions()

        promotions = [
            PromotionResponse(
                code=p["code"],
                description=p["description"],
                discount_rate=p.get("discount_rate"),
                min_order_value=p.get("min_order_value", 0),
                valid_from=p.get("valid_from"),
                valid_until=p.get("valid_until"),
                category=p.get("category"),
            )
            for p in promotions_data
        ]

        logger.info(f"Retrieved {len(promotions)} active promotions")
        return promotions

    except Exception as e:
        logger.error(f"Promotions retrieval error: {e}")
        raise PricingException(str(e))


async def calculate_savings(
    input_data: SavingsCalculationInput,
    repository: PricingRepository,
) -> SavingsCalculationResponse:
    """
    Calculate potential savings from a discount.

    Returns per-unit and total savings, final prices after discount.

    Args:
        input_data: Savings calculation request with price and discount rate
        repository: PricingRepository for data access

    Returns:
        SavingsCalculationResponse with savings details

    Raises:
        ValidationException: If input validation fails
        PricingException: If calculation fails
    """
    try:
        # Validate input
        validated_input = SavingsCalculationInput(
            original_price=input_data.original_price,
            discount_rate=input_data.discount_rate,
            quantity=input_data.quantity,
        )

        # Calculate savings
        savings_data = await repository.calculate_savings(
            original_price=validated_input.original_price,
            discount_rate=validated_input.discount_rate,
        )

        response = SavingsCalculationResponse(
            original_price=validated_input.original_price,
            discount_rate=validated_input.discount_rate,
            quantity=validated_input.quantity,
            per_unit_savings=savings_data.get("per_unit_savings", 0),
            total_savings=savings_data.get("total_savings", 0) * validated_input.quantity,
            final_unit_price=savings_data.get("final_unit_price", 0),
            final_total=savings_data.get("final_unit_price", 0) * validated_input.quantity,
        )

        logger.info(f"Savings calculated: {response.total_savings} on {response.quantity} units")
        return response

    except ValidationException:
        raise
    except Exception as e:
        logger.error(f"Savings calculation error: {e}")
        raise PricingException(str(e))


# ============================================================================
# CUSTOMER TOOLS
# ============================================================================


async def get_customer_history(
    input_data: CustomerHistoryInput,
    repository: CustomerRepository,
) -> CustomerHistoryResponse:
    """
    Get customer order history and statistics.

    Returns total orders, total spent, average order value,
    and detailed list of recent orders.

    Args:
        input_data: Customer history request with user ID
        repository: CustomerRepository for data access

    Returns:
        CustomerHistoryResponse with order history

    Raises:
        ValidationException: If input validation fails
        CustomerException: If retrieval fails
    """
    try:
        # Validate input
        validated_input = CustomerHistoryInput(
            user_id=input_data.user_id,
            limit=input_data.limit,
            include_returns=input_data.include_returns,
        )

        # Check if customer exists
        if not await repository.customer_exists(validated_input.user_id):
            raise NotFoundError("Customer", validated_input.user_id)

        # Get history
        history_data = await repository.get_customer_history(
            user_id=validated_input.user_id,
            limit=validated_input.limit,
        )

        # Build orders
        orders = [
            OrderRecord(
                order_id=o["order_id"],
                date=o["date"],
                total=o["total"],
                status=o.get("status", "completed"),
                item_count=o.get("item_count", 1),
            )
            for o in history_data.get("orders", [])
        ]

        total_orders = len(orders)
        total_spent = sum(o.total for o in orders)
        average_order_value = total_spent / total_orders if total_orders > 0 else 0

        response = CustomerHistoryResponse(
            user_id=validated_input.user_id,
            total_orders=total_orders,
            total_spent=total_spent,
            average_order_value=average_order_value,
            first_order_date=history_data.get("first_order_date"),
            last_order_date=history_data.get("last_order_date"),
            orders=orders,
        )

        logger.info(f"Customer history retrieved: {response.user_id} ({response.total_orders} orders)")
        return response

    except (ValidationException, NotFoundError):
        raise
    except Exception as e:
        logger.error(f"Customer history retrieval error: {e}")
        raise CustomerException(str(e))


async def get_customer_preferences(
    input_data: CustomerPreferencesInput,
    repository: CustomerRepository,
) -> CustomerPreferencesResponse:
    """
    Get customer preferences and settings.

    Returns shipping, payment, and communication preferences.

    Args:
        input_data: Customer preferences request with user ID
        repository: CustomerRepository for data access

    Returns:
        CustomerPreferencesResponse with preferences

    Raises:
        ValidationException: If input validation fails
        NotFoundError: If customer not found
        CustomerException: If retrieval fails
    """
    try:
        # Validate input
        validated_input = CustomerPreferencesInput(user_id=input_data.user_id)

        # Check if customer exists
        if not await repository.customer_exists(validated_input.user_id):
            raise NotFoundError("Customer", validated_input.user_id)

        # Get preferences
        prefs_data = await repository.get_customer_preferences(validated_input.user_id)

        response = CustomerPreferencesResponse(
            user_id=validated_input.user_id,
            preferred_shipping=prefs_data.get("preferred_shipping", "standard"),
            preferred_payment=prefs_data.get("preferred_payment", "credit_card"),
            newsletter_subscribed=prefs_data.get("newsletter_subscribed", True),
            email_notifications=prefs_data.get("email_notifications", True),
            saved_addresses=prefs_data.get("saved_addresses", 0),
            favorite_products=prefs_data.get("favorite_products", []),
            marketing_preferences=prefs_data.get("marketing_preferences", {}),
        )

        logger.info(f"Customer preferences retrieved: {response.user_id}")
        return response

    except (ValidationException, NotFoundError):
        raise
    except Exception as e:
        logger.error(f"Customer preferences retrieval error: {e}")
        raise CustomerException(str(e))


async def save_customer_preferences(
    input_data: SavePreferencesInput,
    repository: CustomerRepository,
) -> CustomerPreferencesResponse:
    """
    Save customer preferences and settings.

    Updates customer's preferred shipping method, payment method,
    and communication preferences.

    Args:
        input_data: Save preferences request with new preferences
        repository: CustomerRepository for data access

    Returns:
        Updated CustomerPreferencesResponse

    Raises:
        ValidationException: If input validation fails
        NotFoundError: If customer not found
        CustomerException: If save fails
    """
    try:
        # Validate input
        validated_input = SavePreferencesInput(
            user_id=input_data.user_id,
            preferred_shipping=input_data.preferred_shipping,
            preferred_payment=input_data.preferred_payment,
            newsletter_subscribed=input_data.newsletter_subscribed,
            email_notifications=input_data.email_notifications,
            marketing_preferences=input_data.marketing_preferences,
            favorite_products=input_data.favorite_products,
        )

        # Check if customer exists
        if not await repository.customer_exists(validated_input.user_id):
            raise NotFoundError("Customer", validated_input.user_id)

        # Build preferences dict
        prefs_update = {}
        if validated_input.preferred_shipping:
            prefs_update["preferred_shipping"] = validated_input.preferred_shipping
        if validated_input.preferred_payment:
            prefs_update["preferred_payment"] = validated_input.preferred_payment
        if validated_input.newsletter_subscribed is not None:
            prefs_update["newsletter_subscribed"] = validated_input.newsletter_subscribed
        if validated_input.email_notifications is not None:
            prefs_update["email_notifications"] = validated_input.email_notifications
        if validated_input.marketing_preferences:
            prefs_update["marketing_preferences"] = validated_input.marketing_preferences
        if validated_input.favorite_products:
            prefs_update["favorite_products"] = validated_input.favorite_products

        # Save preferences
        await repository.save_customer_preferences(validated_input.user_id, prefs_update)

        # Return updated preferences
        prefs_data = await repository.get_customer_preferences(validated_input.user_id)

        response = CustomerPreferencesResponse(
            user_id=validated_input.user_id,
            preferred_shipping=prefs_data.get("preferred_shipping", "standard"),
            preferred_payment=prefs_data.get("preferred_payment", "credit_card"),
            newsletter_subscribed=prefs_data.get("newsletter_subscribed", True),
            email_notifications=prefs_data.get("email_notifications", True),
            saved_addresses=prefs_data.get("saved_addresses", 0),
            favorite_products=prefs_data.get("favorite_products", []),
            marketing_preferences=prefs_data.get("marketing_preferences", {}),
        )

        logger.info(f"Customer preferences saved: {response.user_id}")
        return response

    except (ValidationException, NotFoundError):
        raise
    except Exception as e:
        logger.error(f"Customer preferences save error: {e}")
        raise CustomerException(str(e))


# ============================================================================
# RFQ TOOLS
# ============================================================================


async def create_rfq(
    input_data: CreateRFQInput,
    repository: RFQRepository,
) -> CreateRFQResponse:
    """
    Create a request for quote (RFQ).

    Creates a new RFQ with items, customer info, and delivery requirements.
    Generates unique RFQ ID and sets validity period.

    Args:
        input_data: RFQ creation request with items and customer info
        repository: RFQRepository for data access

    Returns:
        CreateRFQResponse with RFQ ID and details

    Raises:
        ValidationException: If input validation fails
        RFQException: If RFQ creation fails
    """
    try:
        # Validate input
        validated_input = CreateRFQInput(
            items=input_data.items,
            customer_name=input_data.customer_name,
            customer_email=input_data.customer_email,
            delivery_date=input_data.delivery_date,
            special_requirements=input_data.special_requirements,
        )

        # Calculate total quantity
        total_quantity = sum(item.quantity for item in validated_input.items)

        # Create RFQ in repository
        rfq_data = await repository.create_rfq(
            customer_name=validated_input.customer_name,
            customer_email=validated_input.customer_email,
            items=[
                {
                    "product_id": item.product_id,
                    "quantity": item.quantity,
                    "specifications": item.specifications,
                }
                for item in validated_input.items
            ],
            special_requirements=validated_input.special_requirements,
        )

        response = CreateRFQResponse(
            rfq_id=rfq_data.get("rfq_id", f"RFQ-{uuid.uuid4().hex[:8].upper()}"),
            customer_name=validated_input.customer_name,
            customer_email=validated_input.customer_email,
            items=validated_input.items,
            total_quantity=total_quantity,
            status="pending",
            reference_number=rfq_data.get("reference_number", f"REF-{datetime.utcnow().year}-{uuid.uuid4().hex[:4].upper()}"),
        )

        logger.info(f"RFQ created: {response.rfq_id} for {response.customer_name}")
        return response

    except ValidationException:
        raise
    except Exception as e:
        logger.error(f"RFQ creation error: {e}")
        raise RFQException(str(e))


async def get_rfq_status(
    input_data: GetRFQStatusInput,
    repository: RFQRepository,
) -> GetRFQStatusResponse:
    """
    Get status of a request for quote.

    Returns current RFQ status, quote amount if available,
    and any notes or special information.

    Args:
        input_data: RFQ status request with RFQ ID
        repository: RFQRepository for data access

    Returns:
        GetRFQStatusResponse with status and quote details

    Raises:
        ValidationException: If input validation fails
        NotFoundError: If RFQ not found
        RFQException: If status retrieval fails
    """
    try:
        # Validate input
        validated_input = GetRFQStatusInput(rfq_id=input_data.rfq_id)

        # Check if RFQ exists
        if not await repository.rfq_exists(validated_input.rfq_id):
            raise NotFoundError("RFQ", validated_input.rfq_id)

        # Get RFQ status
        status_data = await repository.get_rfq_status(validated_input.rfq_id)

        response = GetRFQStatusResponse(
            rfq_id=validated_input.rfq_id,
            status=status_data.get("status", "pending"),
            created_at=status_data.get("created_at", datetime.utcnow()),
            quote_amount=status_data.get("quote_amount"),
            quote_date=status_data.get("quote_date"),
            quoted_by=status_data.get("quoted_by"),
            valid_until=status_data.get("valid_until"),
            notes=status_data.get("notes"),
            delivery_estimate=status_data.get("delivery_estimate"),
        )

        logger.info(f"RFQ status retrieved: {response.rfq_id} - {response.status}")
        return response

    except (ValidationException, NotFoundError):
        raise
    except Exception as e:
        logger.error(f"RFQ status retrieval error: {e}")
        raise RFQException(str(e))


async def accept_rfq(
    input_data: AcceptRFQInput,
    repository: RFQRepository,
) -> AcceptRFQResponse:
    """
    Accept a request for quote and create order.

    Converts RFQ to order, assigns account manager, and provides
    next steps for order fulfillment.

    Args:
        input_data: RFQ acceptance request with RFQ ID
        repository: RFQRepository for data access

    Returns:
        AcceptRFQResponse with order ID and next steps

    Raises:
        ValidationException: If input validation fails
        NotFoundError: If RFQ not found
        RFQException: If acceptance fails
    """
    try:
        # Validate input
        validated_input = AcceptRFQInput(
            rfq_id=input_data.rfq_id,
            purchase_order_number=input_data.purchase_order_number,
            special_instructions=input_data.special_instructions,
        )

        # Check if RFQ exists
        if not await repository.rfq_exists(validated_input.rfq_id):
            raise NotFoundError("RFQ", validated_input.rfq_id)

        # Accept RFQ
        acceptance_data = await repository.accept_rfq(
            rfq_id=validated_input.rfq_id,
            purchase_order_number=validated_input.purchase_order_number,
        )

        response = AcceptRFQResponse(
            rfq_id=validated_input.rfq_id,
            order_id=acceptance_data.get("order_id", f"ORD-{uuid.uuid4().hex[:8].upper()}"),
            status="accepted",
            purchase_order_number=validated_input.purchase_order_number,
            order_total=acceptance_data.get("order_total", 0),
            next_steps=acceptance_data.get("next_steps", "Invoice will be sent within 24 hours"),
            account_manager=acceptance_data.get("account_manager"),
        )

        logger.info(f"RFQ accepted: {response.rfq_id} -> Order {response.order_id}")
        return response

    except (ValidationException, NotFoundError):
        raise
    except Exception as e:
        logger.error(f"RFQ acceptance error: {e}")
        raise RFQException(str(e))
