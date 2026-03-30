import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

const data = [
  { name: "Rural / Agrícola", value: 38, color: "hsl(152, 60%, 45%)" },
  { name: "Patrimonial", value: 22, color: "hsl(217, 60%, 50%)" },
  { name: "Frota / Auto", value: 18, color: "hsl(38, 92%, 50%)" },
  { name: "Vida em Grupo", value: 12, color: "hsl(280, 65%, 60%)" },
  { name: "Outros", value: 10, color: "hsl(215, 20%, 40%)" },
];

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover border border-border rounded-lg p-2 shadow-xl">
      <p className="text-xs text-foreground font-medium">{payload[0].name}: {payload[0].value}%</p>
    </div>
  );
};

export default function InsuranceDistribution() {
  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <h3 className="text-sm font-heading font-semibold text-foreground mb-4">Distribuição por Ramo</h3>
      <div className="flex items-center gap-4">
        <div className="h-[180px] w-[180px] flex-shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={80}
                paddingAngle={3}
                dataKey="value"
                stroke="none"
              >
                {data.map((entry, index) => (
                  <Cell key={index} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="space-y-2 flex-1">
          {data.map((d) => (
            <div key={d.name} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                <span className="text-xs text-muted-foreground">{d.name}</span>
              </div>
              <span className="text-xs font-semibold text-foreground">{d.value}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}