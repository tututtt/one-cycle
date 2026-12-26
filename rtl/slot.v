// An original, single-entry elastic stage. All control decisions are part
// of its contract. Synchronous reset. Flush always blocks the input.
module slot #(parameter integer MODE=0, parameter integer FAULT=0)(
  input wire clk, reset, flush, in_valid, out_ready,
  input wire [7:0] in_data,
  output wire in_ready, out_valid, output wire [7:0] out_data,
  output reg full, output reg [7:0] saved);
  localparam FLOW = (MODE & 1) != 0;
  localparam SWAP = (MODE & 2) != 0;
  localparam DRAIN = (MODE & 4) != 0;
  assign in_ready = !reset && !flush && (!full || (SWAP && out_ready));
  assign out_valid = !reset && (full ? (!flush || DRAIN)
                                 : (FLOW && !flush && in_valid));
  assign out_data = full ? saved : in_data;
  wire write = in_valid && in_ready;
  wire read = out_ready && out_valid;
  always @(posedge clk) begin
    if (reset || flush) full <= 0;
    else if (write) begin
      full <= !(read && !full);
      if (!(FAULT==1 && full && read)) saved <= in_data;
    end else if (read) full <= 0;
    else if (FAULT==2 && full && !out_ready) full <= 0;
    // Test-only fault injection. All shipping modes use FAULT=0.
    if (FAULT==3 && flush && full && !reset) full <= 1;
  end
endmodule
