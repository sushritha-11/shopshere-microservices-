const router = require("express").Router();

const c = require("../controllers/cart.controller");

const { authenticate, authorize } = require("../middleware/auth");

const internal = require("../middleware/internal");

// ============================================================
// USER CART
// ============================================================

// Get current user's cart
router.get(
  "/api/cart",
  authenticate,
  authorize("USER"),
  c.getCart
);

// Add product to cart
router.post(
  "/api/cart/items",
  authenticate,
  authorize("USER"),
  c.add
);

// Update cart item quantity
router.patch(
  "/api/cart/items/:id",
  authenticate,
  authorize("USER"),
  c.update
);

// Remove cart item
router.delete(
  "/api/cart/items/:id",
  authenticate,
  authorize("USER"),
  c.remove
);

// Clear entire cart
router.delete(
  "/api/cart",
  authenticate,
  authorize("USER"),
  c.clear
);

// ============================================================
// INTERNAL SERVICE ROUTES
// ============================================================

router.get(
  "/internal/cart/:userId",
  internal,
  c.internalCart
);

router.post(
  "/internal/cart/:userId/clear",
  internal,
  c.internalClear
);

module.exports = router;