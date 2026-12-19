import { Router } from "express";
import asyncHandler from "express-async-handler";
import {
  getAllPoducts,
  getMyProducts,
  getProductById,
  postProduct,
  putProduct,
  deleteProduct,
  postReview,
  searchProduct,
  trackProductClick,
  updateProductFlashSale,
} from "../controllers/product";
import { protect } from "../middleware/auth";

export const router: Router = Router();

// @desc     Fetch all Products
// @route    GET /api/products
// @access   Public
router.get("/", asyncHandler(getAllPoducts));

// @desc     Fetch products owned by current authenticated seller
// @route    GET /api/products/mine
// @access   Private
router.get("/mine", asyncHandler(protect), asyncHandler(getMyProducts));

// @desc     Search Products
// @route    GET /api/products/search
// @access   Public
router.get("/search", asyncHandler(searchProduct));

// @desc     Track product click (CTR)
// @route    POST /api/products/:id/click
// @access   Public
router.post("/:id/click", asyncHandler(trackProductClick));

// @desc     Fetch a Product
// @route    GET /api/products/:id
// @access   Public
router.get("/:id", asyncHandler(getProductById));

// @desc     Create a Product (Seller with open shop or Admin)
// @route    POST /api/products
// @access   Private/Seller
router.post("/", asyncHandler(protect), asyncHandler(postProduct));

// @desc     Update a Product (Owner Seller or Admin)
// @route    PUT /api/products/:id
// @access   Private/Seller
router.put("/:id", asyncHandler(protect), asyncHandler(putProduct));

// @desc     Delete a Product (Owner Seller or Admin)
// @route    DELETE /api/products/:id
// @access   Private/Seller
router.delete("/:id", asyncHandler(protect), asyncHandler(deleteProduct));

// @desc     Activate / Deactivate Flash Sale (>100 sold & lowered price)
// @route    PUT /api/products/:id/flash-sale
// @access   Private/Seller
router.put(
  "/:id/flash-sale",
  asyncHandler(protect),
  asyncHandler(updateProductFlashSale)
);

// @desc     Add a Product Review
// @route    POST /api/products/:id/review
// @access   Private
router.post("/:id/review", asyncHandler(protect), asyncHandler(postReview));
