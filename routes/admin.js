var express = require('express');
//const {render}=require('../app');
var router = express.Router();
var productHelpers=require('../helpers/product-helpers');
var userHelpers = require('../helpers/user-helpers');  
const { response } = require('../app');
const adminCredentials={
  Email:"admin@gmail.com",
  Password:"1234"
}

/* GET users listing. */

router.get('/login', (req, res) => {
    if (req.session.adminLoggedIn) {
        res.redirect('/admin')
    } else {
        res.render('admin/login', { admin: true, loginErr: req.session.adminLoginErr })
        req.session.adminLoginErr = false
    }
})
const verifyAdmin = (req, res, next) => {
    if (req.session.adminLoggedIn) {
        next()
    } else {
        res.redirect('/admin/login')
    }
}
router.get('/', verifyAdmin, async (req, res) => {
    let products = await productHelpers.getAllProduct()
    res.render('admin/view-products', { admin: true, products })
})
router.post('/login', (req, res) => {
    if (req.body.Email === adminCredentials.Email &&
        req.body.Password === adminCredentials.Password) {

        req.session.adminLoggedIn = true
        res.redirect('/admin')

    } else {
        req.session.adminLoginErr = true
        res.redirect('/admin/login')
    }
})
router.get('/logout', (req, res) => {
    req.session.adminLoggedIn = false
    res.redirect('/admin/login')
})
router.get('/add-product',verifyAdmin,function(req,res){
  res.render('admin/add-product')

})
router.post('/add-product',verifyAdmin,(req,res)=>{
  
  productHelpers.addProduct(req.body,(id)=>{
    let image=req.files.Image
    console.log(id);
    image.mv('./public/product-images/'+id+'.png',(err,done)=>{
      if(!err){
         res.redirect("/admin")

      }else{
        console.log(err);
      }
    })
  })
})
router.get('/delete-product/:id',verifyAdmin,(req,res)=>{
    let proId=req.params.id
    console.log(proId);
    productHelpers.deleteProduct(proId).then((response)=>{
      res.redirect('/admin/')
    })
    
})
router.get('/edit-product/:id',verifyAdmin,async(req,res)=>{
  let product=await productHelpers.getProductDetails(req.params.id)
  console.log(product)
  res.render('admin/edit-product',{product})
})
router.post('/edit-product/:id', verifyAdmin, async (req, res) => {
  try {
    let id = req.params.id;

    // ✅ Update product first
    await productHelpers.updateProduct(id, req.body);

    // ✅ Then handle image (if exists)
    if (req.files && req.files.Image) {
      let image = req.files.Image;

      await image.mv('./public/product-images/' + id + '.png');
    }

    // ✅ Send response ONLY ONCE at the end
    res.redirect('/admin');

  } catch (err) {
    console.log(err);
    res.status(500).send("Error updating product");
  }
});
router.get('/orders', verifyAdmin, async (req, res) => {
    let orders = await userHelpers.getAllOrders()
    res.render('admin/view-orders', { admin: true, orders })
})
router.post('/change-status', verifyAdmin, (req, res) => {
    let { orderId, status } = req.body
    userHelpers.updateOrderStatus(orderId, status).then(() => {
        res.redirect('/admin/orders')
    })
})
router.get('/search', async (req, res) => {
  let key = req.query.key
  let products = await db.get().collection('product').find({
    Name: { $regex: key, $options: 'i' }
  }).toArray()

  res.render('admin/view-product', { admin: true, products })
})
router.get('/view-order-products/:id', verifyAdmin, async (req, res) => {
  let products = await userHelpers.getOrderProducts(req.params.id)
  
  console.log("ADMIN VIEW PRODUCTS:", products) // debug

  res.render('admin/view-order-products', {
    admin: true,
    products
  })
})
module.exports = router;
