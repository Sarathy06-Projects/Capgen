import { prisma } from "../src/lib/db";
import { CAPTION_PRESETS } from "../src/lib/caption-engine/presets";

async function main() {
  for (const preset of CAPTION_PRESETS) {
    await prisma.captionPreset.upsert({
      where: { slug: preset.slug },
      create: {
        slug: preset.slug,
        name: preset.name,
        category: preset.category,
        isPro: preset.isPro,
        isSystem: true,
        configJson: preset.config as never,
      },
      update: {
        name: preset.name,
        category: preset.category,
        isPro: preset.isPro,
        configJson: preset.config as never,
      },
    });
  }
  console.log(`Seeded ${CAPTION_PRESETS.length} caption presets.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
