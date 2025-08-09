import React, { useState, useRef, useEffect } from "react";
import "./index.css"; // add styles here (for spotlight)
import { v4 as uuidv4 } from "uuid";

type Card = {
    id: string;
    height: number;
    color: string;
};

type ColumnType = "left" | "right";

const getRandomColor = () =>
    `hsl(${Math.floor(Math.random() * 360)}, 80%, 70%)`;

const generateCards = () =>
    Array.from({ length: 4 }, () => ({
        id: uuidv4(),
        height: 100 + Math.floor(Math.random() * 100),
        color: getRandomColor(),
    }));

export default function ShuffleBoard() {
    const [leftCards, setLeftCards] = useState<Card[]>(generateCards());
    const [rightCards, setRightCards] = useState<Card[]>(generateCards());

    const [draggingCard, setDraggingCard] = useState<{
        card: Card;
        from: ColumnType;
        offsetX: number;
        offsetY: number;
    } | null>(null);

    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
    const [highlightIndex, setHighlightIndex] = useState<number | null>(null);
    const [highlightColumn, setHighlightColumn] = useState<ColumnType | null>(
        null
    );
    const [isNearTarget, setIsNearTarget] = useState(false);

    const overlayRef = useRef<HTMLDivElement>(null);
    const rafRef = useRef<number>(0);
    const lastMouseRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

    const computeHighlight = (x: number, y: number) => {
        if (!draggingCard) return;
        const column = draggingCard.from === "left" ? "right" : "left";
        const container = document.getElementById(`${column}-column`);
        if (!container) return;

        const rectContainer = container.getBoundingClientRect();
        const horizontalPadding = 24;
        const insideHorizontally =
            x >= rectContainer.left - horizontalPadding &&
            x <= rectContainer.right + horizontalPadding;

        if (!insideHorizontally) {
            setHighlightIndex(null);
            setHighlightColumn(null);
            setIsNearTarget(false);
            return;
        }

        const children = Array.from(container.children) as HTMLElement[];
        let found = false;
        for (let i = 0; i < children.length; i++) {
            const rect = children[i].getBoundingClientRect();
            if (y < rect.top + rect.height / 2) {
                setHighlightIndex(i);
                setHighlightColumn(column);
                setIsNearTarget(true);
                found = true;
                break;
            }
        }

        if (!found) {
            setHighlightIndex(children.length);
            setHighlightColumn(column);
            setIsNearTarget(true);
        }
    };

    const getDropPosition = (x: number, y: number):
        | { column: ColumnType; index: number }
        | null => {
        if (!draggingCard) return null;
        const column = draggingCard.from === "left" ? "right" : "left";
        const container = document.getElementById(`${column}-column`);
        if (!container) return null;

        const rectContainer = container.getBoundingClientRect();
        const horizontalPadding = 24;
        const insideHorizontally =
            x >= rectContainer.left - horizontalPadding &&
            x <= rectContainer.right + horizontalPadding;
        if (!insideHorizontally) return null;

        const children = Array.from(container.children) as HTMLElement[];
        for (let i = 0; i < children.length; i++) {
            const rect = children[i].getBoundingClientRect();
            if (y < rect.top + rect.height / 2) {
                return { column, index: i };
            }
        }
        return { column, index: children.length };
    };

    const handleMouseMove = (e: MouseEvent) => {
        lastMouseRef.current = { x: e.clientX, y: e.clientY };
        if (rafRef.current) return;
        rafRef.current = requestAnimationFrame(() => {
            const { x, y } = lastMouseRef.current;
            setMousePos({ x, y });
            computeHighlight(x, y);
            rafRef.current = 0;
        });
    };

    const handleMouseUp = () => {
        if (!draggingCard) return;

        // Compute drop target using last mouse position to avoid stale state
        const target = getDropPosition(lastMouseRef.current.x, lastMouseRef.current.y);
        if (target && target.column !== draggingCard.from) {
            const newCard = { ...draggingCard.card };

            if (draggingCard.from === "left") {
                setLeftCards((prev) => prev.filter((c) => c.id !== newCard.id));
                setRightCards((prev) => {
                    const newArr = [...prev];
                    newArr.splice(target.index, 0, newCard);
                    return newArr;
                });
            } else {
                setRightCards((prev) => prev.filter((c) => c.id !== newCard.id));
                setLeftCards((prev) => {
                    const newArr = [...prev];
                    newArr.splice(target.index, 0, newCard);
                    return newArr;
                });
            }
        }

        setDraggingCard(null);
        setHighlightIndex(null);
        setHighlightColumn(null);
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);
    };

    const handleMouseDown = (
        e: React.MouseEvent,
        card: Card,
        from: ColumnType
    ) => {
        const rect = (e.target as HTMLElement).getBoundingClientRect();
        setDraggingCard({
            card,
            from,
            offsetX: e.clientX - rect.left,
            offsetY: e.clientY - rect.top,
        });
        setMousePos({ x: e.clientX, y: e.clientY });

        document.addEventListener("mousemove", handleMouseMove);
        document.addEventListener("mouseup", handleMouseUp);
    };

    // No useEffect for mousePos; we compute highlight inside rAF in mouse handler

    const renderCard = (
        card: Card,
        from: ColumnType
    ) => (
        <div
            key={card.id}
            className="w-40 mb-2 cursor-pointer relative z-0"
            onMouseDown={(e) => handleMouseDown(e, card, from)}
            style={{
                height: card.height,
                backgroundColor: card.color,
                opacity:
                    draggingCard && draggingCard.card.id === card.id ? 0 : 1,
                transition: "opacity 0.2s",
            }}
        />
    );

    const renderColumn = (cards: Card[], col: ColumnType) => {
        const isTarget = draggingCard && col !== draggingCard.from;
        return (
            <div
                id={`${col}-column`}
                className="flex flex-col items-center p-4 bg-gray-100 rounded w-48 relative"
            >
                {cards.map((card, i) => (
                    <React.Fragment key={card.id}>
                        {isTarget && highlightColumn === col && highlightIndex === i && (
                            <div
                                className="w-40 mb-2 bg-blue-400 rounded relative z-30"
                                style={{
                                    height: isNearTarget
                                        ? draggingCard?.card.height ?? 80
                                        : 8,
                                    transition: "height 150ms ease",
                                }}
                            />
                        )}
                        {renderCard(card, col)}
                    </React.Fragment>
                ))}
                {isTarget && highlightColumn === col && highlightIndex === cards.length && (
                    <div
                        className="w-40 mt-2 bg-blue-400 rounded relative z-30"
                        style={{
                            height: isNearTarget
                                ? draggingCard?.card.height ?? 80
                                : 8,
                            transition: "height 150ms ease",
                        }}
                    />
                )}
            </div>
        );
    };

    return (
        <div className="relative min-h-screen flex items-center justify-center bg-white overflow-hidden">
            {/* Columns */}
            <div className="flex gap-10">
                {renderColumn(leftCards, "left")}
                {renderColumn(rightCards, "right")}
            </div>

            {/* Dark Layer with Spotlight */}
            {draggingCard && (
                <div
                    ref={overlayRef}
                    className="fixed top-0 left-0 w-full h-full pointer-events-none z-20 spotlight"
                    style={{
                        "--x": `${mousePos.x}px`,
                        "--y": `${mousePos.y}px`,
                    } as React.CSSProperties}
                />
            )}

            {/* Floating Card */}
            {draggingCard && (
                <div
                    className="fixed z-30 pointer-events-none"
                    style={{
                        left: mousePos.x - draggingCard.offsetX,
                        top: mousePos.y - draggingCard.offsetY,
                        width: 160,
                        height: draggingCard.card.height,
                        backgroundColor: draggingCard.card.color,
                        opacity: 0.9,
                        borderRadius: 4,
                    }}
                />
            )}
        </div>
    );
}
