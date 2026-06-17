var db = require('../config/connection')
var collection = require('../config/collections')
const { ServerDescription } = require('mongodb')
const { resolve } = require('promise')
var objectId = require('mongodb').ObjectId
module.exports = {
    addProduct: (product, callback) => {
        db.get().collection('product').insertOne(product).then((data) => {

            callback(data.insertedId)
        })
    },
    getAllProduct: () => {
        return new Promise(async (resolve, reject) => {
            let product = await db.get().collection(collection.PRODUCT_COLLECTION).find().toArray()
            resolve(product)
        })
    },
    deleteProduct: (prodId) => {
        return new Promise((resolve, reject) => {
            db.get().collection(collection.PRODUCT_COLLECTION).deleteOne({ _id: new objectId(prodId) }).then((response) => {
                console.log(response)
                resolve(response)
            })
        })
    },
    getProductDetails: (prodId) => {
        return new Promise((resolve, reject) => {
            db.get().collection(collection.PRODUCT_COLLECTION).findOne({ _id: new objectId(prodId) }).then((product) => {
                resolve(product)
            })
        })
    },
    updateProduct: (proId, proDetails) => {
        return new Promise((resolve, reject) => {
            db.get().collection(collection.PRODUCT_COLLECTION)
                .updateOne(
                    { _id: new objectId(proId) },
                    {
                        $set: {
                            Name: proDetails.Name,
                            Description: proDetails.Description,
                            Price: proDetails.Price,
                            Category: proDetails.Category
                        }
                    }
                ).then((response) => {
                    resolve()
                })
        })
    },
    searchProduct: (key) => {
        return new Promise(async (resolve, reject) => {
            let products = await db.get().collection(collection.PRODUCT_COLLECTION)
                .find({
                    $or: [
                        { Name: { $regex: key, $options: 'i' } },
                        { Category: { $regex: key, $options: 'i' } }
                    ]
                }).toArray()

            resolve(products)
        })
    }
}