const imageProxies = {};

for (let hostNumber = 1; hostNumber <= 9; hostNumber++) {
  const hostname = `img${hostNumber}.gelbooru.com`;
  imageProxies[`/gelbooru-image/${hostname}`] = {
    target: `https://${hostname}`,
    secure: true,
    changeOrigin: true,
    headers: {
      Referer: 'https://gelbooru.com/',
    },
    pathRewrite: {
      [`^/gelbooru-image/${hostname.replaceAll('.', '\\.')}`]: '',
    },
  };
}

module.exports = {
  '/gelbooru-api': {
    target: 'https://gelbooru.com',
    secure: true,
    changeOrigin: true,
    pathRewrite: {
      '^/gelbooru-api': '/index.php',
    },
  },
  ...imageProxies,
};
