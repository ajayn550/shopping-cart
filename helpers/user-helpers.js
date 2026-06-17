var db = require('../config/connection')
var collection = require('../config/collections')
const { ObjectId } = require('mongodb')
const bcrypt = require('bcrypt')
const { response } = require('../app')
const { resolve } = require('promise')
var objectId = require('mongodb').ObjectId
const Razorpay=require('razorpay')
var instance = new Razorpay({ 
    key_id: 'rzp_test_T12fy5TXy34sRV',
    key_secret: 'ygHUpJUbq0U8QzV71LNpDTVA' 
});


module.exports = {
    doSignup: (userData) => {
        return new Promise(async (resolve, reject) => {

            userData.Password = await bcrypt.hash(userData.Password, 10)

            db.get().collection(collection.USER_COLLECTION)
                .insertOne(userData)
                .then((result) => {
                    resolve(userData)
                })
                .catch((err) => {
                    reject(err)
                })
        })
    },
    doLogin: (userData) => {
        return new Promise(async (resolve, reject) => {
            let loginstatus = false;
            let response = {}
            let user = await db.get().collection(collection.USER_COLLECTION).findOne({ Email: userData.Email })
            if (user) {
                bcrypt.compare(userData.Password, user.Password).then((status) => {
                    if (status) {
                        console.log("Login success")
                        response.user = user
                        response.status = true
                        resolve(response)
                    } else {
                        console.log("Login failed")
                        resolve({ status: false })
                    }
                })
            } else {
                console.log('login failed')
                resolve({status:false})
            }
        })
    },
    addToCart:(proId,userId)=>{
    let proObj={
        item:new objectId(proId),
        quantity:1
    }

    return new Promise(async(resolve,reject)=>{

        let userCart = await db.get().collection(collection.CART_COLLECTION)
        .findOne({user:new objectId(userId)})

        if(userCart){

            let proExist = userCart.products.findIndex(
                product => product.item.toString() === proId
            )

            if(proExist != -1){

                await db.get().collection(collection.CART_COLLECTION)
                .updateOne(
                    { user:new objectId(userId), 'products.item':new objectId(proId) },
                    {
                        $inc:{ 'products.$.quantity':1 }
                    }
                ).then(()=>{
                    resolve()
                })

                

            }else{

                await db.get().collection(collection.CART_COLLECTION)
                .updateOne(
                    { user:new objectId(userId) },
                    {
                        $push:{ products:proObj }
                    }
                )

                resolve()
            }

        }else{

            let cartObj={
                user:new objectId(userId),
                products:[proObj]
            }

            await db.get().collection(collection.CART_COLLECTION)
            .insertOne(cartObj)

            resolve()
        }
    })
},
getCartProducts: (userId) => {
    return new Promise(async (resolve, reject) => {
        let cartItems = await db.get().collection(collection.CART_COLLECTION).aggregate([
            {
                $match: { user: new objectId(userId) }
            },
            {
                $unwind:'$products'
            },
            {
                $project:{
                    item:'$products.item',
                    quantity:'$products.quantity'
                }
            },
            {
                $lookup:{
                    from:collection.PRODUCT_COLLECTION,
                    localField:'item',
                    foreignField:'_id',
                    as:'product'
                }             
            },
            {
                $project:{
                    item:1,quantity:1,product:{$arrayElemAt:['$product',0]}
                }
            }
           
        ]).toArray()
        resolve(cartItems)
    })
},
    getCartCount: (userId) => {
        return new Promise(async (resolve, reject) => {
            let count = 0;
            let cart = await db.get().collection(collection.CART_COLLECTION).findOne({ user: new objectId(userId) })
            if (cart) {
                count = cart.products.length
            }
            resolve(count)
        })
    },
    changeProductQuantity: (details) => {
    details.count = parseInt(details.count)

    return new Promise((resolve, reject) => {

        if (details.count == -1 && details.quantity == 1) {
            db.get().collection(collection.CART_COLLECTION)
                .updateOne(
                    { _id: new objectId(details.cart) },
                    {
                        $pull: { products: { item: new objectId(details.product) } }
                    }
                ).then(() => {
                    resolve({ removeProduct: true })
                })

        } else {
            db.get().collection(collection.CART_COLLECTION)
                .updateOne(
                    { _id: new objectId(details.cart), 'products.item': new objectId(details.product) },
                    {
                        $inc: { 'products.$.quantity': details.count }
                    }
                ).then(() => {
                    resolve({ status: true })
                })
        }
    })
},
removeCartProduct: (details) => {
    return new Promise((resolve, reject) => {
        db.get().collection(collection.CART_COLLECTION)
            .updateOne(
                { _id: new objectId(details.cart) },
                {
                    $pull: { products: { item: new objectId(details.product) } }
                }
            ).then(() => {
                resolve()
            })
    })
},
    getTotalAmount:(userId)=>{
        
        return new Promise(async (resolve, reject) => {
            if (!userId || !objectId.isValid(userId)) {
                return resolve(0)
            }
        let total = await db.get().collection(collection.CART_COLLECTION).aggregate([
            {
                $match: { user: new objectId(userId) }
            },
            {
                $unwind:'$products'
            },
            {
                $project:{
                    item:'$products.item',
                    quantity:'$products.quantity'
                }
            },
            {
                $lookup:{
                    from:collection.PRODUCT_COLLECTION,
                    localField:'item',
                    foreignField:'_id',
                    as:'product'
                }             
            },
            {
                $project:{
                    item:1,quantity:1,product:{$arrayElemAt:['$product',0]}
                }
            },
            {
                $group:{
                    _id:null,
                    total:{$sum:{$multiply:['$quantity',{$toDouble: { $replaceAll: { input: "$product.Price", find: ",", replacement: "" } }}]}}
                }
            }
           
        ]).toArray()
        console.log("AGGREGATION RESULT:", total)
        resolve(total.length > 0 ? total[0].total : 0)
    })
    },
    placeOrder:(order,products,total)=>{
        return new Promise((resolve,reject)=>{
            let status=order['payment-method']==='COD'?'placed':'pending'
            let orderObj={
                deliveryDetails:{
                    mobile:order.mobile,
                    address:order.address,
                    pincode:order.pincode
                },
                userId:new objectId(order.userId),
                paymentMethod:order['payment-method'],
                products:products,
                totalAmount:total,
                status:status,
                date:new Date()
            }
            db.get().collection(collection.ORDER_COLLECTION).insertOne(orderObj).then((response)=>{
                db.get().collection(collection.CART_COLLECTION).deleteOne({user:new objectId(order.userId)})
                resolve(response.insertedId)
            })
        })
    },
    getCartProductList:(userId)=>{
        return new Promise(async(resolve,reject)=>{
            if (!userId || !objectId.isValid(userId)) {
                console.log("❌ Invalid userId:", userId)
                return resolve([])   // prevent crash
            }

            let cart=await db.get().collection(collection.CART_COLLECTION).findOne({user:new objectId(userId)})
            if (cart) {
                resolve(cart.products)
            } else {
                resolve([])
            }
        })
    },
    getUserOrders:(userId)=>{
        return new Promise(async(resolve,reject)=>{
            console.log(userId)
            if (!ObjectId.isValid(userId)) {
                return reject("Invalid userId")
            }

            let orders = await db.get().collection(collection.ORDER_COLLECTION)
                .find({ userId: ObjectId.createFromHexString(userId) })
                .toArray()
            console.log(orders)
            resolve(orders)
        })
    },
    getOrderProducts: (orderId) => {
  return new Promise(async (resolve, reject) => {
    try {
      let products = await db.get().collection(collection.ORDER_COLLECTION).aggregate([
        {
          $match: { _id: new ObjectId(orderId) }
        },
        {
          $unwind: "$products"
        },
        {
          $project: {
            item: "$products.item",
            quantity: "$products.quantity"
          }
        },
        {
          $lookup: {
            from: collection.PRODUCT_COLLECTION,
            localField: "item",
            foreignField: "_id",
            as: "product"
          }
        },
        {
          $project: {
            item: 1,
            quantity: 1,
            product: { $arrayElemAt: ["$product", 0] }
          }
        }
      ]).toArray()

      resolve(products)

    } catch (err) {
      reject(err)
    }
  })
},
    generateRazorpay:(orderId,total)=>{
        return new Promise((resolve,reject)=>{
            var options={
                amount:total*100,
                currency:"INR",
                receipt:""+orderId
            };
            instance.orders.create(options,function(err,order){
                console.log("NEW OREDER",order);
                resolve(order)
            })
        })
    },
    verifyPayment:(details)=>{
        return new Promise((resolve,reject)=>{
            const crypto=require('crypto');
            let hmac=crypto.createHmac('sha256','ygHUpJUbq0U8QzV71LNpDTVA')
            hmac.update(details.payment.razorpay_order_id+'|'+details.payment.razorpay_payment_id);
            hmac=hmac.digest('hex')
            if(hmac===details.payment.razorpay_signature){
                resolve()
            }else{
                reject()
            }
        })
    },
    changePaymentStatus:(orderId)=>{
        return new Promise((resolve,reject)=>{
            db.get().collection(collection.ORDER_COLLECTION)
            .updateOne({_id:new objectId(orderId)},
            {
                $set:{
                    status:'placed'
                }
            }
            ).then(()=>{
                resolve()
            })
        })
    },
    getAllOrders:()=>{
        return new Promise(async(resolve,reject)=>{
            let orders=await db.get().collection(collection.ORDER_COLLECTION)
                .find().toArray()
            resolve(orders)
        })
    },
    updateOrderStatus: (orderId, status) => {
    return new Promise((resolve, reject) => {
        db.get().collection(collection.ORDER_COLLECTION)
            .updateOne(
                { _id: new ObjectId(orderId) },
                { $set: { status: status } }
            ).then(() => {
                resolve()
            })
    })
}
}