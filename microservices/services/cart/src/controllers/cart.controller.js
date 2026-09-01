const CartItem = require("../models/CartItem");
const { getJson } = require("../utils/serviceClient");
const { ok, fail } = require("../utils/apiResponse");

const PRODUCT = () =>
  process.env.PRODUCT_SERVICE_URL || "http://localhost:5003";


async function getCart(req, res) {
  const items = await CartItem
    .find({ userId: req.user.id })
    .lean();

  const out = [];

  for (const item of items) {
    const r = await getJson(
      PRODUCT(),
      `/internal/products/${item.productId}`,
    );

    const p = r.data?.data;

    if (!p) {
      out.push({
        id: item._id,
        productId: null,
        quantity: item.quantity,
        product: null,
        subtotal: 0,
        availableStock: 0,
        available: false,
        status: "PRODUCT_UNAVAILABLE",
      });

      continue;
    }

    const available = p.stock >= item.quantity;

    const status =
      p.stock === 0
        ? "OUT_OF_STOCK"
        : p.stock < item.quantity
          ? "INSUFFICIENT_STOCK"
          : "AVAILABLE";

    out.push({
      id: item._id,
      productId: p._id,
      quantity: item.quantity,
      product: p,
      subtotal: item.quantity * p.price,
      availableStock: p.stock,
      available,
      status,
    });
  }

  /*
   * Calculate the cart total from available items.
   *
   * This response shape matches the frontend contract:
   *
   * {
   *   items: [...],
   *   total: number
   * }
   */
  const total = out
    .filter((item) => item.available)
    .reduce(
      (sum, item) => sum + item.subtotal,
      0,
    );

  return ok(res, {
    items: out,
    total,
  });
}


async function add(req, res) {
  const {
    productId,
    quantity,
  } = req.body;

  const qty = Number(quantity);

  if (
    !productId ||
    !Number.isInteger(qty) ||
    qty < 1
  ) {
    return fail(
      res,
      "productId and a positive integer quantity are required.",
    );
  }

  const r = await getJson(
    PRODUCT(),
    `/internal/products/${productId}`,
  );

  const p = r.data?.data;

  if (!r.ok || !p) {
    return fail(
      res,
      "Product not found.",
      404,
    );
  }

  if (p.stock < qty) {
    return fail(
      res,
      `Only ${p.stock} item(s) are available.`,
      409,
    );
  }

  const item = await CartItem.findOneAndUpdate(
    {
      userId: req.user.id,
      productId,
    },
    {
      quantity: qty,
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    },
  );

  return ok(
    res,
    item,
    "Cart updated.",
  );
}


async function update(req, res) {
  const q = Number(req.body.quantity);

  if (
    !Number.isInteger(q) ||
    q < 1
  ) {
    return fail(
      res,
      "Quantity must be a positive integer.",
    );
  }

  const item = await CartItem.findOne({
    userId: req.user.id,
    _id: req.params.id,
  });

  if (!item) {
    return fail(
      res,
      "Cart item not found.",
      404,
    );
  }

  const r = await getJson(
    PRODUCT(),
    `/internal/products/${item.productId}`,
  );

  const p = r.data?.data;

  if (!p) {
    return fail(
      res,
      "Product not found.",
      404,
    );
  }

  if (p.stock < q) {
    return fail(
      res,
      `Only ${p.stock} item(s) are available.`,
      409,
    );
  }

  item.quantity = q;

  await item.save();

  return ok(
    res,
    item,
    "Cart item updated.",
  );
}


async function remove(req, res) {
  const item =
    await CartItem.findOneAndDelete({
      userId: req.user.id,
      _id: req.params.id,
    });

  if (!item) {
    return fail(
      res,
      "Cart item not found.",
      404,
    );
  }

  return ok(
    res,
    null,
    "Cart item removed.",
  );
}


async function clear(req, res) {
  await CartItem.deleteMany({
    userId: req.user.id,
  });

  return ok(
    res,
    null,
    "Cart cleared.",
  );
}


async function internalCart(req, res) {
  const items = await CartItem
    .find({
      userId: req.params.userId,
    })
    .lean();

  return ok(res, items);
}


async function internalClear(req, res) {
  await CartItem.deleteMany({
    userId: req.params.userId,
  });

  return ok(
    res,
    null,
    "Cart cleared.",
  );
}


module.exports = {
  getCart,
  add,
  update,
  remove,
  clear,
  internalCart,
  internalClear,
};