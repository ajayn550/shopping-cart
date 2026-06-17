var express = require('express');
var router = express.Router();
var productHelpers=require('../helpers/product-helpers')
const userHelpers=require('../helpers/user-helpers');
const { response, render } = require('../app');
const { USER_COLLECTION } = require('../config/collections');
const db = require('../config/connection')
const verifyLogin=(req,res,next)=>{
    if(req.session.userloggedIn){
      next()
    }else{
      req.session.returnTo = req.originalUrl; 
      res.redirect('/login')
    }
  }
/* GET home page. */
router.get('/', async function(req, res, next) {
  let user=req.session.user
  console.log(user);
  let cartCount=null
  if(req.session.user){
      cartCount=await userHelpers.getCartCount(req.session.user._id)
  }
  productHelpers.getAllProduct().then((products)=>{
    
    res.render('user/view-products',{products,user:req.session.user,cartCount})
  })});
  router.get('/login',(req,res)=>{
    if(req.session.user){
      res.redirect('/')
    }else{
        res.render('user/login',{"loginErr":req.session.userloginErr})
        req.session.userloginErr=false
    }
  })
  router.get('/signup',(req,res)=>{
    res.render('user/signup')
  })
  router.post('/signup',(req,res)=>{
    userHelpers.doSignup(req.body).then((response)=>{
       console.log(response);
      
       req.session.user=response
       req.session.user.loggedIn=true
       res.redirect('/')
       
    })
  })
  router.post('/login',(req,res)=>{
  userHelpers.doLogin(req.body).then((response)=>{
    if(response.status){
      req.session.user = response.user
      req.session.userloggedIn = true

      let redirectTo = req.session.returnTo || '/'
      req.session.returnTo = null
      res.redirect(redirectTo)

    } else {
      req.session.userloginErr="Invalid username or password";
      res.redirect('/login')
    }
  })
})
  router.get('/logout',(req,res)=>{
    req.session.user=null
    req.session.userloggedIn=false                                   
    res.redirect('/')
    
  })
 router.get('/cart', verifyLogin, async (req, res) => {
  let products = await userHelpers.getCartProducts(req.session.user._id)
  let cartCount = await userHelpers.getCartCount(req.session.user._id)
  let totalValue=await userHelpers.getTotalAmount(req.session.user._id)
console.log("TOTAL VALUE FROM DB:", totalValue)
  res.render('user/cart', {
    products,
    user: req.session.user._id,
    cartCount,
    totalValue
  })
})
  router.get('/add-to-cart/:id', (req, res) => {
  if (!req.session.userloggedIn) {
    return res.json({ status: false, notLoggedIn: true })
  }
  userHelpers.addToCart(req.params.id, req.session.user._id).then(() => {
    res.json({ status: true })
  })
})
router.post('/change-product-quantity', verifyLogin, async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ status: false, message: "User not logged in" })
  }
  let response = await userHelpers.changeProductQuantity(req.body)
  let count = await userHelpers.getCartCount(req.session.user._id)
  let total=await userHelpers.getTotalAmount(req.session.user._id)

  res.json({ ...response, cartCount: count,total:total })
})
router.post('/remove-cart-product', verifyLogin, async (req, res) => {
  await userHelpers.removeCartProduct(req.body)
  let count = await userHelpers.getCartCount(req.session.user._id)
  res.json({ status: true, cartCount: count })
})
router.get('/place-order',verifyLogin,async(req,res)=>{
  let products=await userHelpers.getCartProducts(req.session.user._id)
  let total=await userHelpers.getTotalAmount(req.session.user._id)
  res.render('user/place-order',{products,totalValue:total,user:req.session.user})
})
router.post('/place-order',async(req,res)=>{
  let products=await userHelpers.getCartProductList(req.body.userId)
  let totalPrice=await userHelpers.getTotalAmount(req.body.userId)
  req.session.total = totalPrice
  userHelpers.placeOrder(req.body,products,totalPrice).then((orderId)=>{
    if(req.body['payment-method']==='COD'){
      res.json({codSuccess:true})
    }else{
      userHelpers.generateRazorpay(orderId,totalPrice).then((response)=>{
        res.json(response)
      })
    }
    
  })
  console.log(req.body)
})
router.get('/order-success',verifyLogin,async(req,res)=>{
  
  res.render('user/order-success',{
    user:req.session.user,
    totalValue:req.session.total
  })
})
router.get('/orders',verifyLogin,async(req,res)=>{
  let orders=await userHelpers.getUserOrders(req.session.user._id)
  res.render('user/orders',{user:req.session.user,orders})
})
router.get('/view-order-products/:id',async(req,res)=>{
  let products=await userHelpers.getOrderProducts(req.params.id)
  res.render('user/view-order-products',{user:req.session.user,products})
})
router.post('/verify-payment',(req,res)=>{
  console.log("VERIFY BODY: ",req.body)

  userHelpers.verifyPayment(req.body).then(()=>{
     userHelpers.changePaymentStatus(req.body.order.receipt).then(()=>{  2
      console.log("Payment Success")
      res.json({status:true})
     })
  }).catch((err)=>{
    console.log(err)
    res.json({status:false})
  })
})
router.get('/search', async (req, res) => {
  let query = req.query.query

  let products = await db.get().collection('product').find({
    Name: { $regex: query, $options: 'i' }
  }).toArray()

  res.render('user/view-products', { products, user: req.session.user })
})


module.exports = router;
