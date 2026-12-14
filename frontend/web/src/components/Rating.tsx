// React
import { FC } from "react";

// UI Library
import { Rate } from "antd";

type Props = {
  rating: number;
  reviews?: number;
};

export const Rating: FC<Props> = ({ rating, reviews }: Props) => {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <Rate disabled allowHalf value={rating} style={{ fontSize: 15, color: "#f69113" }} />
      {typeof reviews === "number" ? (
        <span style={{ fontSize: 13, color: "#666666" }}>
          {Number(rating || 0).toFixed(1)} · {reviews} Ulasan
        </span>
      ) : null}
    </span>
  );
};
