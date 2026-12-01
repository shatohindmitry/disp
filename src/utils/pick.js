module.exports = function pick(data, fields) {
  return fields.reduce((result, field) => {
    if (data[field] !== undefined) result[field] = data[field];
    return result;
  }, {});
};
