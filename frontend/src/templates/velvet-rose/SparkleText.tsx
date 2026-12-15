import React, { useMemo, Fragment } from 'react';
import { plainText } from '../shared/RichText';
import { motion } from 'framer-motion';

interface SparkleTextProps {
  text: string;
  className?: string;
  name?: string;
  sparkleWords?: string[];
}
function WordSparkle({ children }: {children: React.ReactNode;}) {
  const sparkles = useMemo(() => {
    return Array.from(
      {
        length: 3
      },
      (_, i) => ({
        id: i,
        x: Math.random() * 100,
        y: Math.random() * 100,
        delay: Math.random() * 2
      })
    );
  }, []);
  return (
    <span className="relative inline-block">
      <span
        className="relative z-10 text-gold-dark"
        style={{
          textShadow: '0 0 8px rgba(201, 168, 76, 0.4)'
        }}>

        {children}
      </span>
      {sparkles.map((s) =>
      <motion.span
        key={s.id}
        className="absolute pointer-events-none z-20"
        style={{
          left: `${s.x}%`,
          top: `${s.y}%`
        }}
        animate={{
          opacity: [0, 1, 0],
          scale: [0, 1, 0]
        }}
        transition={{
          duration: 1.8,
          delay: s.delay,
          repeat: Infinity,
          repeatDelay: 3 + Math.random() * 2
        }}>

          <svg width="8" height="8" viewBox="0 0 20 20" fill="none">
            <path
            d="M10 0L12.5 7.5L20 10L12.5 12.5L10 20L7.5 12.5L0 10L7.5 7.5L10 0Z"
            fill="#e8d48b" />

          </svg>
        </motion.span>
      )}
    </span>);

}
export function SparkleText({
  text,
  className = '',
  name = '',
  sparkleWords = []
}: SparkleTextProps) {
  const words = plainText(text).split(' ');
  const lowerName = name.toLowerCase();
  return (
    <span className={className}>
      {words.map((word, i) => {
        const cleanWord = word.replace(/[.,!?;:'"—–-]/g, '').toLowerCase();
        const isSpecial =
        sparkleWords.includes(cleanWord) ||
        lowerName && cleanWord.includes(lowerName);
        const punctuation = word.match(/[.,!?;:'"—–-]+$/)?.[0] || '';
        const baseWord = punctuation ? word.slice(0, -punctuation.length) : word;
        return (
          <Fragment key={i}>
            {isSpecial ?
            <>
                <WordSparkle>{baseWord}</WordSparkle>
                {punctuation}
              </> :

            word
            }
            {i < words.length - 1 ? ' ' : ''}
          </Fragment>);

      })}
    </span>);

}