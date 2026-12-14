import { Request, Response } from "express";

import { Order, Product } from "./../models";
import { isDBConnected } from "../config/db";
import {
  mockOrders,
  mockProducts,
  mockUsers,
  nextId,
} from "../config/mockStore";
import { recordProductPurchase } from "../services/searchRanking";

export const postNewOrder = async (req: Request, res: Response) => {
  const {
    orderItems,
    totalItems,
    shippingAddress,
    paymentMethod,
    itemsPrice,
    taxPrice,
    shippingPrice,
    totalPrice,
    searchKeyword,
  } = await req.body;

  if (orderItems && orderItems.length === 0) {
    res.status(400);
    throw new Error("❌ No Items in the Order");
  }

  if (!isDBConnected()) {
    const createdOrder = {
      _id: nextId(),
      user: req.body.user._id,
      orderItems,
      totalItems,
      shippingAddress,
      paymentMethod,
      itemsPrice,
      taxPrice,
      shippingPrice,
      totalPrice,
      isPaid: false,
      isDelivered: false,
      createdAt: new Date().toISOString(),
    };
    mockOrders.push(createdOrder);

    if (Array.isArray(orderItems)) {
      for (const item of orderItems) {
        const prod = mockProducts.find((p) => p._id === item.id);
        if (prod) {
          recordProductPurchase(prod, item.qty, searchKeyword);
        }
      }
    }

    res.status(201).json(createdOrder);
    return;
  }

  const order = new Order({
    user: req.body.user._id,
    orderItems,
    totalItems,
    shippingAddress,
    paymentMethod,
    itemsPrice,
    taxPrice,
    shippingPrice,
    totalPrice,
  });

  const createdOrder = await order.save();

  if (Array.isArray(orderItems)) {
    for (const item of orderItems) {
      const prod = await Product.findById(item.id);
      if (prod) {
        recordProductPurchase(prod, item.qty, searchKeyword);
        await prod.save();
      }
    }
  }

  res.status(201).json(createdOrder);
};

export const getOrders = async (req: Request, res: Response) => {
  if (!isDBConnected()) {
    const orders = mockOrders.filter((o) => {
      const uid = typeof o.user === "string" ? o.user : o.user._id;
      return uid === req.body.user._id;
    });
    res.json(orders);
    return;
  }

  const orders = await Order.find({ user: req.body.user._id });
  res.json(orders);
};

export const getAllOrders = async (_req: Request, res: Response) => {
  if (!isDBConnected()) {
    const orders = mockOrders.map((o) => {
      const uid = typeof o.user === "string" ? o.user : o.user._id;
      const u = mockUsers.find((usr) => usr._id === uid);
      return {
        ...o,
        user: u ? { _id: u._id, id: u._id, name: u.name } : o.user,
      };
    });
    res.json(orders);
    return;
  }

  const orders = await Order.find({}).populate("user", "id name");
  res.json(orders);
};

export const getOrderById = async (req: Request, res: Response) => {
  if (!isDBConnected()) {
    const order = mockOrders.find((o) => o._id === req.params.id);
    if (order) {
      const uid = typeof order.user === "string" ? order.user : order.user._id;
      const u = mockUsers.find((usr) => usr._id === uid);
      res.json({
        ...order,
        user: u
          ? { _id: u._id, name: u.name, email: u.email }
          : order.user,
      });
      return;
    }
    res.status(404);
    throw new Error("❌ Order Not Found");
  }

  const order = await Order.findById(req.params.id).populate(
    "user",
    "name email"
  );
  if (order) {
    res.json(order);
  } else {
    res.status(404);
    throw new Error("❌ Order Not Found");
  }
};

export const updateOrder = async (req: Request, res: Response) => {
  if (!isDBConnected()) {
    const order = mockOrders.find((o) => o._id === req.params.id);
    if (order) {
      order.isDelivered = true;
      order.isPaid = true;
      order.deliveredOn = new Date();
      order.paidOn = new Date();
      res.json({ message: "✅ Product Delivered and Amount received" });
      return;
    }
    res.status(404);
    throw new Error("❌ Order Not Found");
  }

  const order = await Order.findById(req.params.id);

  if (order) {
    order.isDelivered = true;
    order.isPaid = true;
    order.deliveredOn = new Date();
    order.paidOn = new Date();
    await order.save();

    res.json({ message: "✅ Product Delivered and Amount received" });
  } else {
    res.status(404);
    throw new Error("❌ Order Not Found");
  }
};
