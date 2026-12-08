module.exports = ({ config }) => {
  const plugins = [...config.plugins, './plugins/withLocalPreview'];
  if (process.env.ELKITEP_LOCAL_PREVIEW !== '1') return { ...config, plugins };
  return {
    ...config,
    name: 'КУТ БИЛИМ · Тест',
    android: { ...config.android, package: 'kg.kutbilim.preview' },
    plugins,
  };
};
