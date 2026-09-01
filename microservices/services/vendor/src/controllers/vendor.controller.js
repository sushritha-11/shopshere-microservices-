const Vendor = require("../models/Vendor");
const { getJson } = require("../utils/serviceClient");
const { ok, fail } = require("../utils/apiResponse");

const PRODUCT = () =>
  process.env.PRODUCT_SERVICE_URL || "http://localhost:5003";

const ORDER = () =>
  process.env.ORDER_SERVICE_URL || "http://localhost:5005";

const SUPPORT = () =>
  process.env.SUPPORT_SERVICE_URL || "http://localhost:5011";


async function profile(req, res) {
  const userId = String(req.user?._id || req.user?.id || "");

  if (!userId) {
    return fail(res, "Authenticated user id is missing.", 401);
  }

  const vendor = await Vendor.findOne({
    userId,
  }).lean();

  if (!vendor) {
    return fail(res, "Vendor profile not found.", 404);
  }

  return ok(res, vendor);
}


async function dashboard(req, res) {
  const userId = String(req.user?._id || req.user?.id || "");

  if (!userId) {
    return fail(res, "Authenticated user id is missing.", 401);
  }

  const [
    productsResponse,
    ordersResponse,
    issuesResponse,
  ] = await Promise.all([
    getJson(
      PRODUCT(),
      `/api/products?vendorId=${encodeURIComponent(userId)}&limit=100`,
    ),

    getJson(
      ORDER(),
      `/internal/orders/vendor/${encodeURIComponent(userId)}/items`,
    ),

    getJson(
      SUPPORT(),
      `/internal/issues/vendor/${encodeURIComponent(userId)}/count`,
    ),
  ]);

  const products =
    productsResponse.data?.data?.items || [];

  const items =
    ordersResponse.data?.data || [];

  const orderIds = [
    ...new Set(
      items.map((item) => String(item.orderId)),
    ),
  ];

  const sales = items.reduce(
    (sum, item) =>
      sum + Number(item.quantity || 0) * Number(item.unitPrice || 0),
    0,
  );

  const openIssues =
    issuesResponse.data?.data?.count || 0;

  return ok(res, {
    products: products.length,

    orders: orderIds.length,

    lowStock: products.filter(
      (product) => Number(product.stock || 0) < 10,
    ).length,

    openIssues,

    sales,
  });
}


async function internalCreate(req, res) {
  const vendor = await Vendor.create(req.body);

  return ok(
    res,
    vendor,
    "Vendor created.",
    201,
  );
}


async function internalGetByUser(req, res) {
  const vendor = await Vendor.findOne({
    userId: req.params.userId,
  }).lean();

  if (!vendor) {
    return fail(
      res,
      "Vendor not found.",
      404,
    );
  }

  return ok(res, vendor);
}


async function internalList(req, res) {
  const vendors = await Vendor.find()
    .sort({ createdAt: -1 })
    .lean();

  return ok(res, vendors);
}


async function internalUpdate(req, res) {
  const vendor = await Vendor.findByIdAndUpdate(
    req.params.id,
    req.body,
    {
      new: true,
      runValidators: true,
    },
  );

  if (!vendor) {
    return fail(
      res,
      "Vendor not found.",
      404,
    );
  }

  return ok(res, vendor);
}


async function internalRemove(req, res) {
  const vendor =
    await Vendor.findByIdAndDelete(req.params.id);

  if (!vendor) {
    return fail(
      res,
      "Vendor not found.",
      404,
    );
  }

  return ok(res, vendor);
}


module.exports = {
  profile,
  dashboard,
  internalCreate,
  internalGetByUser,
  internalList,
  internalUpdate,
  internalRemove,
};