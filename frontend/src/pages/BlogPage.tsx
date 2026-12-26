import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { MEDIA } from '../data/media';
import { BLOG_POSTS } from '../data/editorial';
import type { BlogPost } from '../types/travel';
import { PageHero } from '../components/shared/PageHero';
import { MediaFrame } from '../components/shared/MediaFrame';
import { Modal } from '../components/ui/modal';
import { ContactCtaBand } from '../components/shared/ContactCtaBand';

export function BlogPage() {
  useSeo(
    'Travel Blog & Planning Guides',
    'Practical travel insights for Varanasi sunrise boat rides, evening Ganga Aarti, Ayodhya–Prayagraj itineraries, and vehicle selection.'
  );

  const [activePost, setActivePost] = useState<BlogPost | null>(null);

  return (
    <div>
      <PageHero
        title="Travel Journal & Guides"
        subtitle="Thoughtful, practical insights drawn from over two decades of road and pilgrimage travel across Uttar Pradesh."
        breadcrumb="Travel Blog"
        image={MEDIA.heroVaranasi}
      />

      <section className="py-16 lg:py-20 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {BLOG_POSTS.map((post) => (
              <article
                key={post.id}
                className="group flex flex-col border border-[#102C52]/12 bg-white rounded-sm overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setActivePost(post)}
                  className="block aspect-[16/10] w-full overflow-hidden bg-[#0B1D35] cursor-pointer text-left"
                >
                  <MediaFrame
                    src={post.image}
                    alt={post.title}
                    className="h-full w-full group-hover:scale-[1.03] transition-transform duration-500"
                  />
                </button>
                <div className="flex flex-1 flex-col p-7">
                  <p className="text-xs font-medium text-[#A8873F]">
                    {post.category} <span aria-hidden="true">·</span> {post.date} <span aria-hidden="true">·</span> {post.readTime}
                  </p>
                  <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#102C52] leading-snug">
                    <button
                      type="button"
                      onClick={() => setActivePost(post)}
                      className="text-left hover:text-[#A8873F] transition-colors cursor-pointer"
                    >
                      {post.title}
                    </button>
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#102C52]/75 flex-1">
                    {post.excerpt}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActivePost(post)}
                    className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#102C52] hover:text-[#A8873F] transition-colors w-fit cursor-pointer"
                  >
                    Read Article
                    <ArrowRight className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <Modal
        open={Boolean(activePost)}
        onClose={() => setActivePost(null)}
        title={activePost?.title ?? ''}
      >
        {activePost && (
          <div className="space-y-5">
            <MediaFrame src={activePost.image} alt={activePost.title} className="aspect-[16/9] w-full rounded-sm" />
            <p className="text-xs font-medium text-[#A8873F]">
              {activePost.category} · {activePost.date} · {activePost.readTime} · {activePost.author}
            </p>
            <div className="space-y-4 text-[15px] leading-relaxed text-[#102C52]/80">
              {activePost.content.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <ContactCtaBand />
    </div>
  );
}
