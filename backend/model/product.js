const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true
        },

        description: {
            type: String,
            required: true
        },

        price: {
            type: Number,
            required: true
        },

        originalPrice: {
            type: Number,
            default: 0
        },

        category: {
            type: String,
            required: true
        },

        stock: {
            type: Number,
            required: true,
            default: 0
        },

        imageUrl: {
            type: String,
            default: ''
        },

        images: {
            type: [String],
            default: []
        },

        image: {
            url: {
                type: String,
                default: ''
            },
            public_id: {
                type: String,
                default: ''
            }
        }
    },
    {
        timestamps: true
    }
);

const Product =
    mongoose.models.Product ||
    mongoose.model('Product', productSchema, 'products');

module.exports = Product;