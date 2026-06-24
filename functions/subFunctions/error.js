const subFunctions = require('./sub');

module.exports.showError = function(error, description) {

    const objErr = {
        time: subFunctions.function_date(),
        user: 'REDACTED',
        description,
    };

    console.log(`${error} des: ${description}`)

}
