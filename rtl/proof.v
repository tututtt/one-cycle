// Transition check, separate from the stimulus-driven probe.
// A legal slot contains either zero or one word. At time 1, both registers
// and all input pins are arbitrary. Check pins and the next abstract queue.
module check #(parameter integer MODE=0, parameter integer FAULT=0)(
  input clk, reset, flush, in_valid, out_ready, input [7:0] in_data,
  output ok);
  wire in_ready,out_valid,full; wire [7:0] out_data,saved;
  slot #(.MODE(MODE),.FAULT(FAULT)) dut(
    clk,reset,flush,in_valid,out_ready,in_data,in_ready,out_valid,out_data,full,saved);

  // Abstract queue update in four cases. No DUT handshake output is used.
  reg ready_ref,valid_ref,next_full;
  reg [7:0] result,next_word;
  always @* begin
    ready_ref=0; valid_ref=0; result=saved;
    next_full=0; next_word=saved;
    if (!reset) begin
      if (flush) begin
        valid_ref = full && (MODE>=4);
      end else if (!full) begin
        ready_ref=1; result=in_data;
        valid_ref=(MODE%2==1) && in_valid;
        next_full=in_valid && !(valid_ref && out_ready);
        next_word=in_data;
      end else begin
        valid_ref=1;
        ready_ref=out_ready && ((MODE/2)%2==1);
        next_full=!out_ready || (ready_ref && in_valid);
        if(ready_ref && in_valid) next_word=in_data;
      end
    end
  end
  reg expect_full, pins_ok; reg [7:0] expected;
  always @(posedge clk) begin
    pins_ok <= (in_ready == ready_ref) && (out_valid == valid_ref) &&
               (!valid_ref || (out_data == result));
    expect_full <= next_full;
    expected <= next_word;
  end
  assign ok=pins_ok && (full==expect_full) && (!expect_full || (saved==expected));
endmodule
