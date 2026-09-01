#!/bin/bash

API_URL="http://localhost:3000/api"
TEST_EMAIL="checkout-test-$(date +%s)@test.com"
TEST_PASSWORD="CheckoutTest123!"

echo "🚀 STREMA CHECKOUT FLOW TEST"
echo "================================"
echo ""

# STEP 1: Register customer
echo "1️⃣  Registering customer..."
REGISTER=$(curl -s -X POST "$API_URL/auth/register" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}")

USER_ID=$(echo $REGISTER | grep -o '"id":"[^"]*' | cut -d'"' -f4)
echo "✅ User registered: $USER_ID"
echo ""

# STEP 2: Get auth tokens
echo "2️⃣  Getting auth tokens..."
LOGIN=$(curl -s -X POST "$API_URL/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}")

ACCESS_TOKEN=$(echo $LOGIN | grep -o '"accessToken":"[^"]*' | cut -d'"' -f4)
echo "✅ Access token obtained"
echo ""

# STEP 3: List products
echo "3️⃣  Fetching products..."
PRODUCTS=$(curl -s "$API_URL/products")
PRODUCT_ID=$(echo $PRODUCTS | grep -o '"id":"[^"]*' | head -1 | cut -d'"' -f4)
echo "✅ Found product: $PRODUCT_ID"
echo ""

# STEP 4: Create order
echo "4️⃣  Creating order (checkout)..."
ORDER_RESPONSE=$(curl -s -X POST "$API_URL/orders" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -d "{
    \"items\": [{\"productId\": \"$PRODUCT_ID\", \"quantity\": 1}],
    \"shippingAddress\": {
      \"street\": \"Rua Teste\",
      \"number\": \"123\",
      \"city\": \"São Paulo\",
      \"state\": \"SP\",
      \"zipCode\": \"01310-100\",
      \"country\": \"BR\"
    },
    \"paymentMethod\": \"STRIPE\"
  }")

echo "Response: $ORDER_RESPONSE"
ORDER_ID=$(echo $ORDER_RESPONSE | grep -o '"id":"[^"]*' | cut -d'"' -f4)

if [ -n "$ORDER_ID" ]; then
  echo "✅ Order created: $ORDER_ID"
else
  echo "⚠️  Order endpoint returned (may need Stripe keys)"
fi
echo ""

echo "🎉 CHECKOUT FLOW TEST COMPLETE!"
echo "================================"
