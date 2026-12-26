// Diagnostic capture. Sample the stable pins immediately before a rising edge.
`timescale 1ns/1ps
module probe #(parameter integer MODE=0);
  reg clk=0, reset=1, flush=0, in_valid=0, out_ready=0;
  reg [7:0] in_data=0;
  wire in_ready,out_valid,full;
  wire [7:0] out_data,saved;
  slot #(.MODE(MODE)) dut(.*);
  task automatic step(input reg rst,clr,v,r,input reg [7:0] data);
    begin
      reset=rst; flush=clr; in_valid=v; out_ready=r; in_data=data;
      #4;
      $display("S %0d %b %b %b %b %b %b %h %h %b", $time+1,reset,flush,in_valid,in_ready,out_valid,out_ready,in_data,out_data,full);
      #1 clk=1; #5 clk=0;
    end
  endtask
  initial begin
    $dumpfile("scope.vcd"); $dumpvars(1,probe);
    // Start empty. The receiver is ready for the first packet.
    step(1,0,0,0,0); step(0,0,1,1,8'hA1); step(0,0,0,1,0); step(0,0,0,1,0);
    // Load A, advance to B, obey backpressure if B is refused.
    step(1,0,0,0,0); step(0,0,1,0,8'hA1); step(0,0,1,1,8'hB2);
    if (full) step(0,0,0,1,0); else step(0,0,1,1,8'hB2);
    step(0,0,0,1,0);
    // Read collides with flush. No new word.
    step(1,0,0,0,0); step(0,0,1,0,8'hA1); step(0,1,0,1,0); step(0,0,0,1,0);
    $finish;
  end
endmodule
