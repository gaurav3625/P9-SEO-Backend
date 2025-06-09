const winston = require('winston');
const {combine, timestamp, json, prettyPrint} = winston.format;

const logger = winston.createLogger(
    {
        level : 'debug',
        format : combine(
            timestamp(),
            json(),
            prettyPrint()
        ),
        transports: [
            // new winston.transports.Console(),
            new winston.transports.File({ filename : 'combined.log'})
        ]
    }
);


//To make use of this logger instance in other files
module.exports = logger;