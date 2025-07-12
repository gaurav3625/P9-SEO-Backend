const app = require('./app');
const config = require("../config");

// Start server
// const PORT = process.env.PORT || 5000;
app.listen(config.port, () => {
    console.log(`Server running on port ${config.port}`);
});