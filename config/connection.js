const { MongoClient } = require('mongodb');

const state = {
  db: null
};

module.exports.connect = function (done) {
  const url = 'mongodb://127.0.0.1:27017';
  const dbname = 'shopping';

  

  MongoClient.connect(url)
    .then((client) => {
      state.db = client.db(dbname);
      console.log("✅ Inside connection.js (connected)");
      done();
    })
    .catch((err) => {
      console.log(" Inside connection.js (error)");
      done(err);
    });
};

module.exports.get = function () {
  return state.db;
};