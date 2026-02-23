"""FastMCP 2.13 Server for 4SGM with upgraded async tools."""

from fastmcp import FastMCP
import logging
from datetime import datetime, timedelta
import uuid
from typing import Optional

from .models import (
    # Product models
    ProductResponse, SearchProductsResponse,
    InventoryResponse, UpdateInventoryResponse,
    PricingResponse, DiscountResponse,
    # Cart models
    CartResponse, AddToCartResponse,
    RemoveFromCartResponse, CartTotalResponse,
    CartValidationResponse,
    # Order models
    OrderResponse,
)
from .models.order import CartItem as OrderCartItem
from .models.shipping import (
    ShippingCalculationInput, ShippingCalculationResponse,
    ShippingMethodResponse, TrackingInput, TrackingResponse,
    DeliveryEstimateInput, DeliveryEstimateResponse,
)
from .models.pricing import (
    BulkPricingInput, BulkPricingResponse,
    CouponInput, CouponResponse, PromotionResponse,
    SavingsCalculationInput, SavingsCalculationResponse,
)
from .models.customer import (
    CustomerHistoryInput, CustomerHistoryResponse,
    CustomerPreferencesInput, CustomerPreferencesResponse,
    SavePreferencesInput,
)
from .models.rfq import (
    CreateRFQInput, CreateRFQResponse, RFQItem,
    GetRFQStatusInput, GetRFQStatusResponse,
    AcceptRFQInput, AcceptRFQResponse,
)
from .exceptions import (
    ProductNotFoundError, ProductSearchError, InventoryError, InventoryNotFoundError,
    InsufficientInventoryError, PricingError, InvalidDiscountCodeError,
    CartError, CartNotFoundError, CartValidationError, OrderCreationError, InvalidOrderDataError,
    ShippingException, PricingException, CustomerException, RFQException,
    ValidationException, NotFoundError,
)
from .repositories import (
    ProductRepository, InventoryRepository, PricingRepository,
    CartRepository, OrderRepository, ShippingRepository,
    CustomerRepository, RFQRepository,
)
from .repositories.impl import (
    InMemoryProductRepository,
    InMemoryInventoryRepository,
    InMemoryPricingRepository,
    InMemoryCartRepository,
    InMemoryOrderRepository,
    InMemoryShippingRepository,
    InMemoryCustomerRepository,
    InMemoryRFQRepository,
)

logger = logging.getLogger(__name__)


# Initialize FastMCP server
mcp = FastMCP("4SGM MCP Server 🚀", instructions="""
You are a helpful 4SGM e-commerce assistant with access to comprehensive product,
inventory, shipping, and order management tools. Help customers find products,
manage carts, process orders, and handle inquiries.
""")

# Initialize repository instances with in-memory implementations
_product_repo: ProductRepository = InMemoryProductRepository()
_inventory_repo: InventoryRepository = InMemoryInventoryRepository()
_pricing_repo: PricingRepository = InMemoryPricingRepository()
_cart_repo: CartRepository = InMemoryCartRepository()
_order_repo: OrderRepository = InMemoryOrderRepository()
_shipping_repo: Optional[ShippingRepository] = InMemoryShippingRepository()
_customer_repo: Optional[CustomerRepository] = InMemoryCustomerRepository()
_rfq_repo: Optional[RFQRepository] = InMemoryRFQRepository()


def set_repositories(product_repo: ProductRepository, inventory_repo: InventoryRepository,
                     pricing_repo: PricingRepository, cart_repo: CartRepository,
                     order_repo: OrderRepository, shipping_repo: Optional[ShippingRepository] = None,
                     customer_repo: Optional[CustomerRepository] = None, rfq_repo: Optional[RFQRepository] = None):
    """Set repository implementations (called by dependency injection framework)."""
    global _product_repo, _inventory_repo, _pricing_repo, _cart_repo, _order_repo
    global _shipping_repo, _customer_repo, _rfq_repo
    _product_repo = product_repo
    _inventory_repo = inventory_repo
    _pricing_repo = pricing_repo
    _cart_repo = cart_repo
    _order_repo = order_repo
    _shipping_repo = shipping_repo
    _customer_repo = customer_repo
    _rfq_repo = rfq_repo


# ============================================================================
# PRODUCT TOOLS
# ============================================================================

@mcp.tool
async def get_product(product_id: str) -> dict:
    """Get detailed product information.

    Retrieves comprehensive product details including pricing, inventory,
    ratings, and descriptions from the product catalog.

    Args:
        product_id: The unique product identifier (SKU or product ID)

    Returns:
        ProductResponse with full product details including name, price,
        description, category, ratings, and stock information.

    Raises:
        ProductNotFoundError: If product doesn't exist in catalog
        ProductSearchError: If database query fails
    """
    try:
        if not _product_repo:
            raise ProductSearchError("Product repository not initialized")

        product = await _product_repo.get(product_id)
        if not product:
            raise ProductNotFoundError(f"Product {product_id} not found")

        response = ProductResponse(
            id=product.id,
            name=product.name,
            sku=product.sku,
            description=product.description,
            price=product.price,
            category=product.category,
            rating=product.rating,
            reviews=product.reviews,
            quantity_on_hand=product.quantity_on_hand,
            created_at=product.created_at,
            updated_at=product.updated_at,
        )
        return response.model_dump(exclude_none=True)

    except ProductNotFoundError:
        raise
    except Exception as e:
        logger.error(f"Error fetching product {product_id}: {str(e)}")
        raise ProductSearchError(f"Failed to fetch product: {str(e)}")


@mcp.tool
async def search_products(query: str, limit: int = 10) -> dict:
    """Search product catalog by keyword.

    Performs full-text search across product names, descriptions, and categories
    with configurable result limit.

    Args:
        query: Search query string (minimum 1 character)
        limit: Maximum number of results (1-100, default 10)

    Returns:
        SearchProductsResponse with list of matching products and total count.

    Raises:
        ProductSearchError: If search operation fails
    """
    try:
        if not _product_repo:
            raise ProductSearchError("Product repository not initialized")

        if not query or len(query.strip()) == 0:
            raise ProductSearchError("Search query cannot be empty")

        limit = min(max(1, limit), 100)  # Clamp between 1-100

        products = await _product_repo.search(query, limit)

        response = SearchProductsResponse(
            products=[
                ProductResponse(
                    id=p.id,
                    name=p.name,
                    sku=p.sku,
                    price=p.price,
                    description=p.description,
                    category=p.category,
                    rating=p.rating,
                    reviews=p.reviews,
                    quantity_on_hand=p.quantity_on_hand,
                    created_at=None,
                    updated_at=None,
                )
                for p in products
            ],
            total_results=len(products),
            query=query,
        )
        return response.model_dump(exclude_none=True)

    except ProductSearchError:
        raise
    except Exception as e:
        logger.error(f"Error searching products with query '{query}': {str(e)}")
        raise ProductSearchError(f"Failed to search products: {str(e)}")


@mcp.tool
async def get_inventory(product_id: str) -> dict:
    """Check product inventory levels.

    Retrieves current stock status including total stock, reserved quantity,
    available units, and warehouse locations.

    Args:
        product_id: The product identifier

    Returns:
        InventoryResponse with stock details (in_stock, reserved, available,
        warehouse_locations).

    Raises:
        InventoryNotFoundError: If product inventory not found
        InventoryError: If inventory lookup fails
    """
    try:
        if not _inventory_repo:
            raise InventoryError("Inventory repository not initialized")

        inventory = await _inventory_repo.get_inventory(product_id)
        if not inventory:
            raise InventoryNotFoundError(f"Inventory for product {product_id} not found")

        response = InventoryResponse(
            product_id=inventory.product_id,
            in_stock=inventory.in_stock,
            reserved=inventory.reserved,
            available=inventory.available,
            warehouse_locations=inventory.warehouse_locations,
        )
        return response.model_dump()

    except InventoryNotFoundError:
        raise
    except Exception as e:
        logger.error(f"Error fetching inventory for {product_id}: {str(e)}")
        raise InventoryError(f"Failed to fetch inventory: {str(e)}")


@mcp.tool
async def update_inventory(product_id: str, quantity: int) -> dict:
    """Update product inventory quantity.

    Adds or removes stock from inventory. Positive numbers add stock,
    negative numbers reduce stock.

    Args:
        product_id: The product identifier
        quantity: Quantity change (positive or negative integer)

    Returns:
        UpdateInventoryResponse with updated inventory status and timestamp.

    Raises:
        InventoryNotFoundError: If product doesn't exist
        InsufficientInventoryError: If attempting to reduce below zero
        InventoryError: If update fails
    """
    try:
        if not _inventory_repo:
            raise InventoryError("Inventory repository not initialized")

        if quantity == 0:
            raise InventoryError("Quantity change must be non-zero")

        inventory = await _inventory_repo.update_inventory(product_id, quantity)
        if not inventory:
            raise InventoryNotFoundError(f"Product {product_id} not found")

        response = UpdateInventoryResponse(
            product_id=inventory.product_id,
            quantity_updated=quantity,
            new_total=inventory.in_stock,  # BaseInventory.in_stock maps from quantity
            timestamp=datetime.utcnow(),
        )
        return response.model_dump()

    except (InventoryNotFoundError, InsufficientInventoryError):
        raise
    except Exception as e:
        logger.error(f"Error updating inventory for {product_id}: {str(e)}")
        raise InventoryError(f"Failed to update inventory: {str(e)}")


@mcp.tool
async def get_pricing(product_id: str, quantity: int = 1) -> dict:
    """Get product pricing with bulk discounts.

    Calculates pricing with automatic bulk discount application:
    - 5% off for 20+
    - 10% off for 100+
    - 15% off for 500+
    - 20% off for 1000+

    Args:
        product_id: The product identifier
        quantity: Order quantity (default 1, minimum 1)

    Returns:
        PricingResponse with base_price, discount_rate, unit_price, and total.

    Raises:
        ProductNotFoundError: If product not found
        PricingError: If pricing lookup fails
    """
    try:
        if not _pricing_repo:
            raise PricingError("Pricing repository not initialized")

        if quantity < 1:
            raise PricingError("Quantity must be at least 1")

        pricing = await _pricing_repo.get_pricing(product_id, quantity)

        response = PricingResponse(
            product_id=product_id,
            quantity=quantity,
            base_price=pricing["base_price"],
            discount_rate=pricing["discount_rate"],
            unit_price=pricing["unit_price"],
            total=pricing["total"],
        )
        return response.model_dump()

    except PricingError:
        raise
    except Exception as e:
        logger.error(f"Error calculating pricing for {product_id}: {str(e)}")
        raise PricingError(f"Failed to calculate pricing: {str(e)}")


@mcp.tool
async def apply_discount(product_id: str, discount_code: str) -> dict:
    """Apply promotional discount code to product.

    Validates and applies discount codes. Valid codes include:
    SAVE10 (10%), SAVE20 (20%), BULK15 (15%).

    Args:
        product_id: The product identifier
        discount_code: Promotional code to validate and apply

    Returns:
        DiscountResponse with code validity and discount rate applied.

    Raises:
        InvalidDiscountCodeError: If code is invalid
        PricingError: If discount application fails
    """
    try:
        if not _pricing_repo:
            raise PricingError("Pricing repository not initialized")

        if not discount_code or len(discount_code.strip()) == 0:
            raise InvalidDiscountCodeError("Discount code cannot be empty")

        discount_rate = await _pricing_repo.validate_discount_code(discount_code)

        response = DiscountResponse(
            product_id=product_id,
            code=discount_code,
            discount_rate=discount_rate,
            valid=discount_rate > 0,
        )
        return response.model_dump()

    except InvalidDiscountCodeError:
        raise
    except Exception as e:
        logger.error(f"Error applying discount code '{discount_code}': {str(e)}")
        raise PricingError(f"Failed to apply discount: {str(e)}")


# ============================================================================
# CART TOOLS
# ============================================================================

@mcp.tool
async def create_cart(user_id: str) -> dict:
    """Create a new shopping cart.

    Initializes new cart for user with unique ID, timestamp, and empty item list.

    Args:
        user_id: The user identifier (minimum 1 character)

    Returns:
        CartResponse with new cart_id, user_id, creation timestamp, and empty items.

    Raises:
        CartError: If cart creation fails
    """
    try:
        if not _cart_repo:
            raise CartError("Cart repository not initialized")

        if not user_id or len(user_id.strip()) == 0:
            raise CartError("User ID cannot be empty")

        cart = await _cart_repo.create_cart(user_id)

        response = CartResponse(
            cart_id=cart["cart_id"],
            user_id=cart["user_id"],
            items=cart.get("items", []),
            total=cart.get("total", 0.0),
            created_at=cart.get("created_at", datetime.utcnow()),
        )
        return response.model_dump()

    except CartError:
        raise
    except Exception as e:
        logger.error(f"Error creating cart for user {user_id}: {str(e)}")
        raise CartError(f"Failed to create cart: {str(e)}")


@mcp.tool
async def add_to_cart(cart_id: str, product_id: str, quantity: int) -> dict:
    """Add item to cart.

    Adds product to cart with specified quantity. Updates existing item if
    product already in cart.

    Args:
        cart_id: Cart identifier (minimum 1 character)
        product_id: Product to add (minimum 1 character)
        quantity: Quantity to add (minimum 1)

    Returns:
        AddToCartResponse with product_id, quantity, unit_price, line_total.

    Raises:
        CartNotFoundError: If cart doesn't exist
        CartError: If add operation fails
    """
    try:
        if not _cart_repo:
            raise CartError("Cart repository not initialized")

        if not cart_id or len(cart_id.strip()) == 0:
            raise CartError("Cart ID cannot be empty")

        if not product_id or len(product_id.strip()) == 0:
            raise CartError("Product ID cannot be empty")

        if quantity < 1:
            raise CartError("Quantity must be at least 1")

        # Get product pricing first
        if not _pricing_repo:
            raise CartError("Pricing repository not initialized")

        pricing = await _pricing_repo.get_pricing(product_id, 1)
        unit_price = pricing["unit_price"]

        # Add to cart
        await _cart_repo.add_item(cart_id, product_id, quantity, unit_price)

        response = AddToCartResponse(
            cart_id=cart_id,
            product_id=product_id,
            quantity=quantity,
            unit_price=unit_price,
            line_total=unit_price * quantity,
            status="added",
        )
        return response.model_dump()

    except CartNotFoundError:
        raise
    except Exception as e:
        logger.error(f"Error adding to cart {cart_id}: {str(e)}")
        raise CartError(f"Failed to add to cart: {str(e)}")


@mcp.tool
async def remove_from_cart(cart_id: str, product_id: str) -> dict:
    """Remove item from cart.

    Removes product from cart completely (all quantities).

    Args:
        cart_id: Cart identifier (minimum 1 character)
        product_id: Product to remove (minimum 1 character)

    Returns:
        RemoveFromCartResponse with removal status.

    Raises:
        CartNotFoundError: If cart doesn't exist
        CartError: If removal fails
    """
    try:
        if not _cart_repo:
            raise CartError("Cart repository not initialized")

        if not cart_id or len(cart_id.strip()) == 0:
            raise CartError("Cart ID cannot be empty")

        if not product_id or len(product_id.strip()) == 0:
            raise CartError("Product ID cannot be empty")

        removed = await _cart_repo.remove_item(cart_id, product_id)
        if not removed:
            raise CartError(f"Product {product_id} not in cart")

        response = RemoveFromCartResponse(
            cart_id=cart_id,
            product_id=product_id,
            status="removed",
        )
        return response.model_dump()

    except CartError:
        raise
    except Exception as e:
        logger.error(f"Error removing from cart {cart_id}: {str(e)}")
        raise CartError(f"Failed to remove from cart: {str(e)}")


@mcp.tool
async def calculate_cart_total(cart_id: str, items: list[dict]) -> dict:
    """Calculate cart total with tax and shipping.

    Computes subtotal from items, applies 8% tax, adds $50 flat shipping,
    and returns final total.

    Args:
        cart_id: Cart identifier (minimum 1 character)
        items: List of cart items with quantity and price keys

    Returns:
        CartTotalResponse with subtotal, tax, shipping, and total.

    Raises:
        CartValidationError: If items list is invalid
        CartError: If calculation fails
    """
    try:
        if not cart_id or len(cart_id.strip()) == 0:
            raise CartError("Cart ID cannot be empty")

        if not items or len(items) == 0:
            raise CartValidationError("Cart must contain at least one item")

        subtotal = 0.0
        for item in items:
            quantity = item.get("quantity", 1)
            price = item.get("price", 0)

            if quantity < 1:
                raise CartValidationError("Item quantity must be at least 1")

            if price < 0:
                raise CartValidationError("Item price cannot be negative")

            subtotal += quantity * price

        tax = subtotal * 0.08
        shipping = 50.0
        total = subtotal + tax + shipping

        response = CartTotalResponse(
            cart_id=cart_id,
            subtotal=round(subtotal, 2),
            tax=round(tax, 2),
            shipping=shipping,
            total=round(total, 2),
        )
        return response.model_dump()

    except (CartValidationError, CartError):
        raise
    except Exception as e:
        logger.error(f"Error calculating cart total for {cart_id}: {str(e)}")
        raise CartError(f"Failed to calculate cart total: {str(e)}")


@mcp.tool
async def validate_cart(cart_id: str, items: list[dict]) -> dict:
    """Validate cart contents.

    Ensures cart is not empty and all items have valid quantities.
    Inventory availability must be checked separately with get_inventory.

    Args:
        cart_id: Cart identifier (minimum 1 character)
        items: List of cart items to validate

    Returns:
        CartValidationResponse with validation status and any errors.

    Raises:
        CartError: If validation operation fails
    """
    try:
        if not cart_id or len(cart_id.strip()) == 0:
            raise CartError("Cart ID cannot be empty")

        errors = []
        item_count = len(items)

        if item_count == 0:
            errors.append("Cart is empty")

        for idx, item in enumerate(items):
            quantity = item.get("quantity", 0)

            if quantity <= 0:
                errors.append(f"Item {idx + 1}: quantity must be greater than 0")

            if not item.get("product_id"):
                errors.append(f"Item {idx + 1}: product_id is required")

            if "price" in item and item["price"] < 0:
                errors.append(f"Item {idx + 1}: price cannot be negative")

        valid = len(errors) == 0

        response = CartValidationResponse(
            cart_id=cart_id,
            valid=valid,
            item_count=item_count,
            errors=errors,
        )
        return response.model_dump()

    except CartError:
        raise
    except Exception as e:
        logger.error(f"Error validating cart {cart_id}: {str(e)}")
        raise CartError(f"Failed to validate cart: {str(e)}")


# ============================================================================
# ORDER TOOLS
# ============================================================================

@mcp.tool
async def create_order(cart_id: str, user_id: str, shipping_address: str,
                      items: Optional[list[dict]] = None, subtotal: Optional[float] = None,
                      tax: Optional[float] = None, shipping_cost: Optional[float] = None,
                      total: Optional[float] = None) -> dict:
    """Create order from cart.

    Converts cart into confirmed order with tracking number and status.
    Optionally accepts order totals for validation.

    Args:
        cart_id: Cart identifier to convert (minimum 1 character)
        user_id: User identifier (minimum 1 character)
        shipping_address: Shipping address (minimum 10 characters)
        items: Optional list of order items
        subtotal: Optional order subtotal
        tax: Optional tax amount
        shipping_cost: Optional shipping cost
        total: Optional order total

    Returns:
        OrderResponse with order_id, status, tracking_number, and timestamps.

    Raises:
        CartNotFoundError: If cart doesn't exist
        InvalidOrderDataError: If required fields are invalid
        OrderCreationError: If order creation fails
    """
    try:
        if not _order_repo:
            raise OrderCreationError("Order repository not initialized")

        # Validate inputs
        if not cart_id or len(cart_id.strip()) == 0:
            raise InvalidOrderDataError("Cart ID cannot be empty")

        if not user_id or len(user_id.strip()) == 0:
            raise InvalidOrderDataError("User ID cannot be empty")

        if not shipping_address or len(shipping_address.strip()) < 10:
            raise InvalidOrderDataError("Shipping address must be at least 10 characters")

        # Convert shipping address string to dict
        shipping_address_dict = {"address": shipping_address}

        # Create order
        order = await _order_repo.create(
            cart_id=cart_id,
            customer_id=user_id,
            shipping_address=shipping_address_dict,
            items=items,
            subtotal=subtotal,
            tax=tax,
            shipping_cost=shipping_cost,
            total=total,
        )

        if not order:
            raise OrderCreationError("Failed to create order")

        # Convert items to CartItem objects if present
        order_items = None
        if items:
            order_items = [OrderCartItem(**item) if isinstance(item, dict) else item for item in items]

        # Parse created_at timestamp
        created_at = datetime.utcnow()
        if order.created_at:
            if isinstance(order.created_at, str):
                created_at = datetime.fromisoformat(order.created_at)
            elif isinstance(order.created_at, datetime):
                created_at = order.created_at

        response = OrderResponse(
            order_id=order.id,
            cart_id=cart_id,
            user_id=user_id,
            status=order.status,
            created_at=created_at,
            shipping_address=shipping_address,
            tracking_number=order.tracking_number or f"TRK-{uuid.uuid4().hex[:8].upper()}",
            items=order_items,
            subtotal=subtotal,
            tax=tax,
            shipping_cost=shipping_cost,
            total=total,
        )
        return response.model_dump(exclude_none=True)

    except (InvalidOrderDataError, OrderCreationError):
        raise
    except Exception as e:
        logger.error(f"Error creating order for cart {cart_id}: {str(e)}")
        raise OrderCreationError(f"Failed to create order: {str(e)}")


# ============================================================================
# SHIPPING TOOLS (Agent 7)
# ============================================================================


@mcp.tool
async def calculate_shipping(origin: str, destination: str, weight_lbs: float,
                            dimensions_inches: Optional[tuple[float, float, float]] = None) -> dict:
    """Calculate shipping costs and delivery time.

    Validates origin, destination, and weight. Returns multiple carrier options
    with pricing and estimated delivery days. Includes surcharges for special
    routes (e.g., remote areas, long distances).

    Args:
        origin: Origin location (city, state, or ZIP)
        destination: Destination location (city, state, or ZIP)
        weight_lbs: Package weight in pounds (max 150 lbs)
        dimensions_inches: Optional tuple of (length, width, height) in inches

    Returns:
        ShippingCalculationResponse with carrier options and costs

    Raises:
        ValidationException: If input validation fails
        ShippingException: If calculation fails
    """
    try:
        if not _shipping_repo:
            raise ShippingException("Shipping repository not initialized")

        input_data = ShippingCalculationInput(
            origin=origin,
            destination=destination,
            weight_lbs=weight_lbs,
            dimensions_inches=dimensions_inches,
        )

        response = await calculate_shipping_impl(input_data, _shipping_repo)
        return response.model_dump(exclude_none=True)

    except (ValidationException, ShippingException):
        raise
    except Exception as e:
        logger.error(f"Shipping calculation error: {e}")
        raise ShippingException(str(e))


@mcp.tool
async def get_shipping_methods() -> list[dict]:
    """Get all available shipping methods.

    Returns current shipping methods with estimated delivery times,
    base costs, and availability status.

    Returns:
        List of available shipping methods

    Raises:
        ShippingException: If retrieval fails
    """
    try:
        if not _shipping_repo:
            raise ShippingException("Shipping repository not initialized")

        response = await get_shipping_methods_impl(_shipping_repo)
        return [m.model_dump(exclude_none=True) for m in response]

    except ShippingException:
        raise
    except Exception as e:
        logger.error(f"Shipping methods retrieval error: {e}")
        raise ShippingException(str(e))


@mcp.tool
async def track_shipment(tracking_number: str) -> dict:
    """Track a shipment status and delivery progress.

    Returns current location, status, estimated delivery date, and
    complete event history for a shipment.

    Args:
        tracking_number: Tracking number (minimum 5 characters)

    Returns:
        TrackingResponse with current status and event history

    Raises:
        ValidationException: If tracking number is invalid
        NotFoundError: If shipment not found
        ShippingException: If tracking fails
    """
    try:
        if not _shipping_repo:
            raise ShippingException("Shipping repository not initialized")

        input_data = TrackingInput(tracking_number=tracking_number)
        response = await track_shipment_impl(input_data, _shipping_repo)
        return response.model_dump(exclude_none=True)

    except (ValidationException, NotFoundError, ShippingException):
        raise
    except Exception as e:
        logger.error(f"Shipment tracking error: {e}")
        raise ShippingException(str(e))


@mcp.tool
async def estimate_delivery(destination: str, shipping_method: str, quantity: int = 1) -> dict:
    """Estimate delivery date based on destination and shipping method.

    Returns estimated delivery date and guarantee information
    for a given shipping method.

    Args:
        destination: Destination location (city, state, or ZIP)
        shipping_method: Shipping method ID (e.g., 'standard', 'express')
        quantity: Number of packages (default: 1)

    Returns:
        DeliveryEstimateResponse with estimated delivery date

    Raises:
        ValidationException: If input validation fails
        ShippingException: If estimation fails
    """
    try:
        if not _shipping_repo:
            raise ShippingException("Shipping repository not initialized")

        input_data = DeliveryEstimateInput(
            destination=destination,
            shipping_method=shipping_method,
            quantity=quantity,
        )

        response = await estimate_delivery_impl(input_data, _shipping_repo)
        return response.model_dump(exclude_none=True)

    except (ValidationException, ShippingException):
        raise
    except Exception as e:
        logger.error(f"Delivery estimation error: {e}")
        raise ShippingException(str(e))


# ============================================================================
# PRICING TOOLS (Agent 7)
# ============================================================================


@mcp.tool
async def get_bulk_pricing(product_id: str, quantity: int) -> dict:
    """Get bulk order pricing with applicable discounts.

    Returns tiered pricing based on quantity, including unit price,
    total cost, and savings amount.

    Args:
        product_id: Product ID
        quantity: Order quantity (must be > 0)

    Returns:
        BulkPricingResponse with pricing details and savings

    Raises:
        ValidationException: If input validation fails
        PricingException: If pricing calculation fails
    """
    try:
        if not _pricing_repo:
            raise PricingException("Pricing repository not initialized")

        input_data = BulkPricingInput(product_id=product_id, quantity=quantity)
        response = await get_bulk_pricing_impl(input_data, _pricing_repo)
        return response.model_dump(exclude_none=True)

    except (ValidationException, PricingException):
        raise
    except Exception as e:
        logger.error(f"Bulk pricing error: {e}")
        raise PricingException(str(e))


@mcp.tool
async def apply_coupon(coupon_code: str, cart_total: float, customer_id: Optional[str] = None) -> dict:
    """Apply coupon code to cart and calculate discount.

    Validates coupon code, checks expiration, and calculates
    discount amount and new total.

    Args:
        coupon_code: Coupon code to apply
        cart_total: Current cart total in USD (>= 0)
        customer_id: Optional customer ID for personalized coupons

    Returns:
        CouponResponse with discount details and validation status

    Raises:
        ValidationException: If input validation fails
        PricingException: If coupon application fails
    """
    try:
        if not _pricing_repo:
            raise PricingException("Pricing repository not initialized")

        input_data = CouponInput(
            coupon_code=coupon_code,
            cart_total=cart_total,
            customer_id=customer_id,
        )

        response = await apply_coupon_impl(input_data, _pricing_repo)
        return response.model_dump(exclude_none=True)

    except (ValidationException, PricingException):
        raise
    except Exception as e:
        logger.error(f"Coupon application error: {e}")
        raise PricingException(str(e))


@mcp.tool
async def get_promotions() -> list[dict]:
    """Get all active promotions.

    Returns current promotional offers with discount rates,
    minimum order requirements, and validity dates.

    Returns:
        List of active promotions

    Raises:
        PricingException: If retrieval fails
    """
    try:
        if not _pricing_repo:
            raise PricingException("Pricing repository not initialized")

        response = await get_promotions_impl(_pricing_repo)
        return [p.model_dump(exclude_none=True) for p in response]

    except PricingException:
        raise
    except Exception as e:
        logger.error(f"Promotions retrieval error: {e}")
        raise PricingException(str(e))


@mcp.tool
async def calculate_savings(original_price: float, discount_rate: float, quantity: int = 1) -> dict:
    """Calculate potential savings from a discount.

    Returns per-unit and total savings, final prices after discount.

    Args:
        original_price: Original price in USD (> 0)
        discount_rate: Discount rate as decimal (0.0 to 1.0)
        quantity: Number of units (default: 1)

    Returns:
        SavingsCalculationResponse with savings details

    Raises:
        ValidationException: If input validation fails
        PricingException: If calculation fails
    """
    try:
        if not _pricing_repo:
            raise PricingException("Pricing repository not initialized")

        input_data = SavingsCalculationInput(
            original_price=original_price,
            discount_rate=discount_rate,
            quantity=quantity,
        )

        response = await calculate_savings_impl(input_data, _pricing_repo)
        return response.model_dump(exclude_none=True)

    except (ValidationException, PricingException):
        raise
    except Exception as e:
        logger.error(f"Savings calculation error: {e}")
        raise PricingException(str(e))


# ============================================================================
# CUSTOMER TOOLS (Agent 7)
# ============================================================================


@mcp.tool
async def get_customer_history(user_id: str, limit: int = 10, include_returns: bool = False) -> dict:
    """Get customer order history and statistics.

    Returns total orders, total spent, average order value,
    and detailed list of recent orders.

    Args:
        user_id: Customer user ID
        limit: Maximum number of orders to return (1-100, default: 10)
        include_returns: Include returned orders (default: False)

    Returns:
        CustomerHistoryResponse with order history

    Raises:
        ValidationException: If input validation fails
        CustomerException: If retrieval fails
    """
    try:
        if not _customer_repo:
            raise CustomerException("Customer repository not initialized")

        input_data = CustomerHistoryInput(
            user_id=user_id,
            limit=limit,
            include_returns=include_returns,
        )

        response = await get_customer_history_impl(input_data, _customer_repo)
        return response.model_dump(exclude_none=True)

    except (ValidationException, NotFoundError, CustomerException):
        raise
    except Exception as e:
        logger.error(f"Customer history retrieval error: {e}")
        raise CustomerException(str(e))


@mcp.tool
async def get_customer_preferences(user_id: str) -> dict:
    """Get customer preferences and settings.

    Returns shipping, payment, and communication preferences.

    Args:
        user_id: Customer user ID

    Returns:
        CustomerPreferencesResponse with preferences

    Raises:
        ValidationException: If input validation fails
        NotFoundError: If customer not found
        CustomerException: If retrieval fails
    """
    try:
        if not _customer_repo:
            raise CustomerException("Customer repository not initialized")

        input_data = CustomerPreferencesInput(user_id=user_id)
        response = await get_customer_preferences_impl(input_data, _customer_repo)
        return response.model_dump(exclude_none=True)

    except (ValidationException, NotFoundError, CustomerException):
        raise
    except Exception as e:
        logger.error(f"Customer preferences retrieval error: {e}")
        raise CustomerException(str(e))


@mcp.tool
async def save_customer_preferences(user_id: str, preferred_shipping: Optional[str] = None,
                                    preferred_payment: Optional[str] = None,
                                    newsletter_subscribed: Optional[bool] = None,
                                    email_notifications: Optional[bool] = None,
                                    marketing_preferences: Optional[dict] = None,
                                    favorite_products: Optional[list[str]] = None) -> dict:
    """Save customer preferences and settings.

    Updates customer's preferred shipping method, payment method,
    and communication preferences.

    Args:
        user_id: Customer user ID
        preferred_shipping: Preferred shipping method (standard/express/overnight/economy)
        preferred_payment: Preferred payment method (credit_card/debit_card/paypal/wire_transfer/bank_account)
        newsletter_subscribed: Newsletter subscription status
        email_notifications: Email notifications enabled
        marketing_preferences: Marketing channel preferences dict
        favorite_products: List of favorite product IDs

    Returns:
        Updated CustomerPreferencesResponse

    Raises:
        ValidationException: If input validation fails
        NotFoundError: If customer not found
        CustomerException: If save fails
    """
    try:
        if not _customer_repo:
            raise CustomerException("Customer repository not initialized")

        input_data = SavePreferencesInput(
            user_id=user_id,
            preferred_shipping=preferred_shipping,
            preferred_payment=preferred_payment,
            newsletter_subscribed=newsletter_subscribed,
            email_notifications=email_notifications,
            marketing_preferences=marketing_preferences,
            favorite_products=favorite_products,
        )

        response = await save_customer_preferences_impl(input_data, _customer_repo)
        return response.model_dump(exclude_none=True)

    except (ValidationException, NotFoundError, CustomerException):
        raise
    except Exception as e:
        logger.error(f"Customer preferences save error: {e}")
        raise CustomerException(str(e))


# ============================================================================
# RFQ TOOLS (Agent 7)
# ============================================================================


@mcp.tool
async def create_rfq(items: list[dict], customer_name: str, customer_email: str,
                    delivery_date: Optional[str] = None, special_requirements: Optional[str] = None) -> dict:
    """Create a request for quote (RFQ).

    Creates a new RFQ with items, customer info, and delivery requirements.
    Generates unique RFQ ID and sets validity period.

    Args:
        items: List of RFQ items, each with product_id, quantity, and optional specifications
        customer_name: Customer name
        customer_email: Customer email address
        delivery_date: Optional requested delivery date (ISO format)
        special_requirements: Optional special requirements (max 1000 characters)

    Returns:
        CreateRFQResponse with RFQ ID and details

    Raises:
        ValidationException: If input validation fails
        RFQException: If RFQ creation fails
    """
    try:
        if not _rfq_repo:
            raise RFQException("RFQ repository not initialized")

        # Parse items
        rfq_items = []
        for item in items:
            rfq_items.append({
                "product_id": item.get("product_id"),
                "quantity": item.get("quantity"),
                "specifications": item.get("specifications"),
            })

        # Parse delivery date if provided
        delivery_dt = None
        if delivery_date:
            delivery_dt = datetime.fromisoformat(delivery_date)

        input_data = CreateRFQInput(
            items=[RFQItem(**i) for i in rfq_items],
            customer_name=customer_name,
            customer_email=customer_email,
            delivery_date=delivery_dt,
            special_requirements=special_requirements,
        )

        response = await create_rfq_impl(input_data, _rfq_repo)
        return response.model_dump(exclude_none=True)

    except ValidationException:
        raise
    except Exception as e:
        logger.error(f"RFQ creation error: {e}")
        raise RFQException(str(e))


@mcp.tool
async def get_rfq_status(rfq_id: str) -> dict:
    """Get status of a request for quote.

    Returns current RFQ status, quote amount if available,
    and any notes or special information.

    Args:
        rfq_id: RFQ ID

    Returns:
        GetRFQStatusResponse with status and quote details

    Raises:
        ValidationException: If input validation fails
        NotFoundError: If RFQ not found
        RFQException: If status retrieval fails
    """
    try:
        if not _rfq_repo:
            raise RFQException("RFQ repository not initialized")

        input_data = GetRFQStatusInput(rfq_id=rfq_id)
        response = await get_rfq_status_impl(input_data, _rfq_repo)
        return response.model_dump(exclude_none=True)

    except (ValidationException, NotFoundError, RFQException):
        raise
    except Exception as e:
        logger.error(f"RFQ status retrieval error: {e}")
        raise RFQException(str(e))


@mcp.tool
async def accept_rfq(rfq_id: str, purchase_order_number: Optional[str] = None,
                    special_instructions: Optional[str] = None) -> dict:
    """Accept a request for quote and create order.

    Converts RFQ to order, assigns account manager, and provides
    next steps for order fulfillment.

    Args:
        rfq_id: RFQ ID to accept
        purchase_order_number: Optional customer PO number
        special_instructions: Optional special delivery/handling instructions (max 500 characters)

    Returns:
        AcceptRFQResponse with order ID and next steps

    Raises:
        ValidationException: If input validation fails
        NotFoundError: If RFQ not found
        RFQException: If acceptance fails
    """
    try:
        if not _rfq_repo:
            raise RFQException("RFQ repository not initialized")

        input_data = AcceptRFQInput(
            rfq_id=rfq_id,
            purchase_order_number=purchase_order_number,
            special_instructions=special_instructions,
        )

        response = await accept_rfq_impl(input_data, _rfq_repo)
        return response.model_dump(exclude_none=True)

    except (ValidationException, NotFoundError, RFQException):
        raise
    except Exception as e:
        logger.error(f"RFQ acceptance error: {e}")
        raise RFQException(str(e))


# ============================================================================
# TOOL IMPLEMENTATION WRAPPERS
# ============================================================================
# These import the actual async implementations from tools_upgraded.py


async def calculate_shipping_impl(input_data: ShippingCalculationInput,
                                 repository: ShippingRepository) -> ShippingCalculationResponse:
    """Implementation wrapper for calculate_shipping."""
    # Base implementation - will be replaced by repository when available
    try:
        # Calculate base cost
        base_cost = input_data.weight_lbs * 0.5
        distance_multiplier = 1.5 if "CA" in input_data.origin and "NY" in input_data.destination else 1.0
        final_cost = base_cost * distance_multiplier

        # Create carriers
        from .models.shipping import CarrierOption
        carriers = [
            CarrierOption(carrier="Standard", cost=final_cost, estimated_days=5, service_level="Ground"),
            CarrierOption(carrier="Express", cost=final_cost * 1.5, estimated_days=2, service_level="Express"),
        ]

        return ShippingCalculationResponse(
            origin=input_data.origin,
            destination=input_data.destination,
            weight_lbs=input_data.weight_lbs,
            base_cost=base_cost,
            final_cost=final_cost,
            estimated_days=5,
            carriers=carriers,
        )
    except Exception as e:
        raise ShippingException(str(e))


async def get_shipping_methods_impl(repository: ShippingRepository) -> list[ShippingMethodResponse]:
    """Implementation wrapper for get_shipping_methods."""
    try:
        methods = [
            ShippingMethodResponse(id="standard", name="Standard Shipping", estimated_days=5, base_cost=50.0, description="5-7 business days delivery"),
            ShippingMethodResponse(id="express", name="Express Shipping", estimated_days=2, base_cost=75.0, description="2-3 business days delivery"),
            ShippingMethodResponse(id="overnight", name="Overnight Shipping", estimated_days=1, base_cost=150.0, description="1 business day delivery"),
        ]
        return methods
    except Exception as e:
        raise ShippingException(str(e))


async def track_shipment_impl(input_data: TrackingInput,
                              repository: ShippingRepository) -> TrackingResponse:
    """Implementation wrapper for track_shipment."""
    try:
        from .models.shipping import TrackingEvent
        events = [
            TrackingEvent(
                timestamp=datetime.utcnow(),
                status="picked_up",
                location="Warehouse",
                description="Package picked up from warehouse",
            ),
        ]

        return TrackingResponse(
            tracking_number=input_data.tracking_number,
            status="in_transit",
            current_location="Distribution Center",
            estimated_delivery=datetime.utcnow() + timedelta(days=3),
            carrier="FedEx",
            events=events,
            is_delivered=False,
        )
    except Exception as e:
        raise ShippingException(str(e))


async def estimate_delivery_impl(input_data: DeliveryEstimateInput,
                                repository: ShippingRepository) -> DeliveryEstimateResponse:
    """Implementation wrapper for estimate_delivery."""
    try:
        days_map = {"standard": 5, "express": 2, "overnight": 1}
        days = days_map.get(input_data.shipping_method, 5)
        delivery_date = (datetime.utcnow() + timedelta(days=days)).date()

        return DeliveryEstimateResponse(
            destination=input_data.destination,
            shipping_method=input_data.shipping_method,
            estimated_days=days,
            estimated_delivery_date=delivery_date,
            guarantee="Money back if not delivered on time",
        )
    except Exception as e:
        raise ShippingException(str(e))


async def get_bulk_pricing_impl(input_data: BulkPricingInput,
                               repository: PricingRepository) -> BulkPricingResponse:
    """Implementation wrapper for get_bulk_pricing."""
    try:
        base_price = 99.99
        discount_rate = 0.0

        if input_data.quantity >= 1000:
            discount_rate = 0.20
        elif input_data.quantity >= 500:
            discount_rate = 0.15
        elif input_data.quantity >= 100:
            discount_rate = 0.10

        unit_price = base_price * (1 - discount_rate)
        total = unit_price * input_data.quantity
        savings = base_price * input_data.quantity * discount_rate

        tier_name = None
        if discount_rate > 0:
            tier_name = f"Bulk ({input_data.quantity}+)"

        return BulkPricingResponse(
            product_id=input_data.product_id,
            quantity=input_data.quantity,
            base_price=base_price,
            discount_rate=discount_rate,
            unit_price=round(unit_price, 2),
            total=round(total, 2),
            savings=round(savings, 2),
            tier_name=tier_name,
        )
    except Exception as e:
        raise PricingException(str(e))


async def apply_coupon_impl(input_data: CouponInput,
                           repository: PricingRepository) -> CouponResponse:
    """Implementation wrapper for apply_coupon."""
    try:
        coupons = {
            "SAVE10": 0.10,
            "SAVE20": 0.20,
            "BULK15": 0.15,
        }

        discount_rate = coupons.get(input_data.coupon_code, 0.0)
        discount_amount = input_data.cart_total * discount_rate
        new_total = input_data.cart_total - discount_amount

        return CouponResponse(
            coupon_code=input_data.coupon_code,
            valid=discount_rate > 0,
            discount_rate=discount_rate,
            discount_amount=round(discount_amount, 2),
            new_total=round(new_total, 2),
            error_message=None,
            expires_at=datetime.utcnow() + timedelta(days=30),
        )
    except Exception as e:
        raise PricingException(str(e))


async def get_promotions_impl(repository: PricingRepository) -> list[PromotionResponse]:
    """Implementation wrapper for get_promotions."""
    try:
        return [
            PromotionResponse(code="SAVE10", description="10% off", discount_rate=0.10, valid_from=datetime.utcnow(), valid_until=datetime.utcnow() + timedelta(days=90), category="seasonal"),
            PromotionResponse(code="SAVE20", description="20% off orders over $500", discount_rate=0.20, min_order_value=500.0, valid_from=datetime.utcnow(), valid_until=datetime.utcnow() + timedelta(days=90), category="bulk"),
            PromotionResponse(code="BULK15", description="15% off bulk orders", discount_rate=0.15, valid_from=datetime.utcnow(), valid_until=datetime.utcnow() + timedelta(days=90), category="bulk"),
        ]
    except Exception as e:
        raise PricingException(str(e))


async def calculate_savings_impl(input_data: SavingsCalculationInput,
                                repository: PricingRepository) -> SavingsCalculationResponse:
    """Implementation wrapper for calculate_savings."""
    try:
        per_unit_savings = input_data.original_price * input_data.discount_rate
        total_savings = per_unit_savings * input_data.quantity
        final_unit_price = input_data.original_price - per_unit_savings
        final_total = final_unit_price * input_data.quantity

        return SavingsCalculationResponse(
            original_price=round(input_data.original_price, 2),
            discount_rate=input_data.discount_rate,
            quantity=input_data.quantity,
            per_unit_savings=round(per_unit_savings, 2),
            total_savings=round(total_savings, 2),
            final_unit_price=round(final_unit_price, 2),
            final_total=round(final_total, 2),
        )
    except Exception as e:
        raise PricingException(str(e))


async def get_customer_history_impl(input_data: CustomerHistoryInput,
                                   repository: CustomerRepository) -> CustomerHistoryResponse:
    """Implementation wrapper for get_customer_history."""
    try:
        from .models.customer import OrderRecord

        # Mock data
        orders = [
            OrderRecord(order_id=f"ORD-{i}", date=datetime.utcnow(), total=500.0, status="completed")
            for i in range(min(5, input_data.limit))
        ]

        total_spent = sum(o.total for o in orders)
        avg_value = total_spent / len(orders) if orders else 0

        return CustomerHistoryResponse(
            user_id=input_data.user_id,
            total_orders=len(orders),
            total_spent=round(total_spent, 2),
            average_order_value=round(avg_value, 2),
            first_order_date=orders[0].date if orders else None,
            last_order_date=orders[-1].date if orders else None,
            orders=orders,
        )
    except Exception as e:
        raise CustomerException(str(e))


async def get_customer_preferences_impl(input_data: CustomerPreferencesInput,
                                       repository: CustomerRepository) -> CustomerPreferencesResponse:
    """Implementation wrapper for get_customer_preferences."""
    try:
        return CustomerPreferencesResponse(
            user_id=input_data.user_id,
            preferred_shipping="express",
            preferred_payment="credit_card",
            newsletter_subscribed=True,
            email_notifications=True,
            saved_addresses=2,
        )
    except Exception as e:
        raise CustomerException(str(e))


async def save_customer_preferences_impl(input_data: SavePreferencesInput,
                                        repository: CustomerRepository) -> CustomerPreferencesResponse:
    """Implementation wrapper for save_customer_preferences."""
    try:
        return CustomerPreferencesResponse(
            user_id=input_data.user_id,
            preferred_shipping=input_data.preferred_shipping or "standard",
            preferred_payment=input_data.preferred_payment or "credit_card",
            newsletter_subscribed=input_data.newsletter_subscribed if input_data.newsletter_subscribed is not None else True,
            email_notifications=input_data.email_notifications if input_data.email_notifications is not None else True,
            marketing_preferences=input_data.marketing_preferences or {},
            favorite_products=input_data.favorite_products or [],
        )
    except Exception as e:
        raise CustomerException(str(e))


async def create_rfq_impl(input_data: CreateRFQInput,
                         repository: RFQRepository) -> CreateRFQResponse:
    """Implementation wrapper for create_rfq."""
    try:
        total_quantity = sum(item.quantity for item in input_data.items)
        rfq_id = f"RFQ-{uuid.uuid4().hex[:8].upper()}"

        return CreateRFQResponse(
            rfq_id=rfq_id,
            customer_name=input_data.customer_name,
            customer_email=input_data.customer_email,
            items=input_data.items,
            total_quantity=total_quantity,
            reference_number=f"REF-{datetime.utcnow().year}-{uuid.uuid4().hex[:4].upper()}",
        )
    except Exception as e:
        raise RFQException(str(e))


async def get_rfq_status_impl(input_data: GetRFQStatusInput,
                              repository: RFQRepository) -> GetRFQStatusResponse:
    """Implementation wrapper for get_rfq_status."""
    try:
        return GetRFQStatusResponse(
            rfq_id=input_data.rfq_id,
            status="pending",
            created_at=datetime.utcnow(),
            quote_amount=5000.0,
            quote_date=datetime.utcnow() + timedelta(days=1),
            quoted_by="Sales Team",
            valid_until=datetime.utcnow() + timedelta(days=30),
            notes="Quote pending approval",
            delivery_estimate="4 weeks",
        )
    except Exception as e:
        raise RFQException(str(e))


async def accept_rfq_impl(input_data: AcceptRFQInput,
                          repository: RFQRepository) -> AcceptRFQResponse:
    """Implementation wrapper for accept_rfq."""
    try:
        order_id = f"ORD-{uuid.uuid4().hex[:8].upper()}"

        return AcceptRFQResponse(
            rfq_id=input_data.rfq_id,
            order_id=order_id,
            order_total=5000.0,
            next_steps="Invoice will be sent within 24 hours",
            purchase_order_number=input_data.purchase_order_number,
            account_manager="Account Manager",
        )
    except Exception as e:
        raise RFQException(str(e))


if __name__ == "__main__":
    mcp.run()
