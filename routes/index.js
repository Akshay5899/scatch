const express = require("express");
const isLoggedIn = require("../middlewares/isLoggedIn");
const userModel = require("../models/user-model");
const productModel = require("../models/product-model");

const router = express.Router();

// ---------- HOME PAGE ----------
router.get("/", (req, res) => {
    const error = req.flash("error");
    res.render("index", { 
        error,
        user: req.user || null,  // pass user here
        loggedin: !!req.user     // optional
    });
});


// ---------- SHOP PAGE ----------
router.get("/shop", isLoggedIn, async (req, res) => {
    try {
        const products = await productModel.find();
        const success = req.flash("success");
        res.render("shop", { 
            products, 
            success, 
            user: req.user || null 
        });
    } catch (err) {
        console.error(err);
        res.status(500).send("Internal Server Error");
    }
});

// ---------- VIEW CART ----------
router.get("/cart", isLoggedIn, async (req, res) => {
    try {
        const user = await userModel
            .findOne({ email: req.user.email })
            .populate("cart.product"); // must match model name

        if (!user) return res.redirect("/login");

        let totalMRP = 0;
        let totalDiscount = 0;
        const platformFee = 20;

        // Calculate totals safely
        user.cart.forEach(item => {
            if (!item.product) return; // skip broken items
            totalMRP += item.product.price * item.quantity;
            totalDiscount += item.product.discount * item.quantity;
        });

        const bill = totalMRP - totalDiscount + platformFee;

        res.render("cart", {
            user,
            totalMRP,
            totalDiscount,
            platformFee,
            bill
        });
    } catch (err) {
        console.error(err);
        res.status(500).send("Internal Server Error");
    }
});

// ---------- INCREASE QUANTITY ----------
router.get("/cart/increase/:id", isLoggedIn, async (req, res) => {
    try {
        const user = await userModel.findOne({ email: req.user.email });

        const item = user.cart.find(
            i => i.product && i.product.toString() === req.params.id
        );

        if (item) item.quantity += 1;

        await user.save();
        res.redirect("/cart");
    } catch (err) {
        console.error(err);
        res.status(500).send("Internal Server Error");
    }
});

// ---------- DECREASE QUANTITY ----------
router.get("/cart/decrease/:id", isLoggedIn, async (req, res) => {
    try {
        const user = await userModel.findOne({ email: req.user.email });

        const item = user.cart.find(
            i => i.product && i.product.toString() === req.params.id
        );

        if (item && item.quantity > 1) {
            item.quantity -= 1;
        } else {
            // Remove item if quantity becomes 0 or if product is undefined
            user.cart = user.cart.filter(
                i => i.product && i.product.toString() !== req.params.id
            );
        }

        await user.save();
        res.redirect("/cart");
    } catch (err) {
        console.error(err);
        res.status(500).send("Internal Server Error");
    }
});

// ---------- ADD TO CART ----------
router.get("/addtocart/:productid", isLoggedIn, async (req, res) => {
    try {
        const user = await userModel.findOne({ email: req.user.email });

        const existingItem = user.cart.find(
            i => i.product && i.product.toString() === req.params.productid
        );

        if (existingItem) {
            existingItem.quantity += 1;
        } else {
            user.cart.push({
                product: req.params.productid,
                quantity: 1
            });
        }

        await user.save();
        req.flash("success", "Added to cart");
        res.redirect("/shop");
    } catch (err) {
        console.error(err);
        req.flash("error", "Something went wrong");
        res.redirect("/shop");
    }
});

// ---------- REMOVE ITEM FROM CART ----------
router.get("/cart/remove/:id", isLoggedIn, async (req, res) => {
    try {
        const user = await userModel.findOne({ email: req.user.email });

        // Remove the item completely from cart
        user.cart = user.cart.filter(
            i => i.product && i.product.toString() !== req.params.id
        );

        await user.save();
        req.flash("success", "Item removed from cart");
        res.redirect("/cart");
    } catch (err) {
        console.error(err);
        req.flash("error", "Something went wrong");
        res.redirect("/cart");
    }
});


module.exports = router;
