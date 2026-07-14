export async function loadData() {
  const [index, changelog] = await Promise.all([
    fetch("data/index.json").then((r) => r.json()),
    fetch("data/changelog.json").then((r) => r.json()).catch(() => []),
  ]);
  const byId = new Map(index.items.map((i) => [i.id, i]));
  return {
    generatedAt: index.generatedAt,
    marketplaceName: index.marketplaceName,
    marketplaceDescription: index.marketplaceDescription,
    repoUrl: index.repoUrl,
    items: index.items,
    byId,
    changelog,
  };
}
