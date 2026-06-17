var db = require('./config/connection')
var express = require('express');
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');
var createError = require('http-errors');
const userHelpers = require('./helpers/user-helpers')

var userRouter = require('./routes/user');
var adminRouter = require('./routes/admin');
const { engine } = require('express-handlebars');

var app = express();
var fileupload = require('express-fileupload');
var session=require('express-session')
// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'hbs');
app.engine('hbs', engine({
  extname: 'hbs',
  defaultLayout: 'layout',
  layoutsDir: __dirname + '/views/layouts/',
  partialsDir: __dirname + '/views/partials/',
  runtimeOptions: {
  allowProtoPropertiesByDefault: true,
  allowProtoMethodsByDefault: true
},
  helpers: {
    eq: function (a, b) {
      return a == b;
    },
    inc: function (value) {
      return parseInt(value) + 1;
    }
  }
}))


app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));
app.use(fileupload());
app.use(session({secret:"Key",cookie:{maxAge:600000}}))
app.use(async (req, res, next) => {
  res.locals.user = req.session.user

  if (req.session.user) {
    const cartCount = await userHelpers.getCartCount(req.session.user._id)
    res.locals.cartCount = cartCount
  } else {
    res.locals.cartCount = 0
  }

  next()
})

app.use('/', userRouter);
app.use('/admin', adminRouter);

// 404
app.use(function(req, res, next) {
  next(createError(404));
});

// error handler
app.use(function(err, req, res, next) {
  res.locals.message = err.message;
  res.locals.error = req.app.get('env') === 'development' ? err : {};

  res.status(err.status || 500);
  res.render('error');
});

module.exports = app;